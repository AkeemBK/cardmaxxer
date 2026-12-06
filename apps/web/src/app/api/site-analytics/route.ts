import { SeverityNumber } from "@opentelemetry/api-logs";
import { after, connection } from "next/server";
import { emitPosthogApplicationLog, flushPosthogApplicationLogs } from "@/instrumentation";
import { analyticsStatus, loadSiteStats, passwordMatches } from "@/lib/site-analytics";

const fails = new Map<string, number[]>();

function caller(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  return forwarded.split(",")[0]?.trim() || "local";
}

function blocked(request: Request) {
  const now = Date.now();
  const recent = (fails.get(caller(request)) ?? []).filter((time) => now - time < 10 * 60 * 1000);
  fails.set(caller(request), recent);
  return recent.length >= 8;
}

function noteFailure(request: Request) {
  const key = caller(request);
  const recent = fails.get(key) ?? [];
  recent.push(Date.now());
  fails.set(key, recent);
}

function logSiteAnalyticsRequest(body: string, severityNumber: SeverityNumber, attributes: Record<string, string | number | boolean>) {
  emitPosthogApplicationLog(body, severityNumber, attributes);
  after(async () => {
    await flushPosthogApplicationLogs().catch(() => {});
  });
}

export async function GET() {
  await connection();
  return Response.json({ status: analyticsStatus() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  await connection();
  const status = analyticsStatus();
  if (status !== "ready") {
    logSiteAnalyticsRequest("Site analytics request unavailable", SeverityNumber.WARN, {
      route: "/api/site-analytics",
      analytics_status: status,
    });
    return Response.json({ status }, { headers: { "Cache-Control": "no-store" } });
  }
  if (blocked(request)) {
    logSiteAnalyticsRequest("Site analytics request rate limited", SeverityNumber.WARN, {
      route: "/api/site-analytics",
    });
    return Response.json(
      { status, error: "Too many tries. Wait a few minutes and try again." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  let password = "";
  try {
    const text = await request.text();
    if (text.length > 2000) throw new Error("too long");
    const body = JSON.parse(text) as { password?: unknown };
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return Response.json({ status, error: "Enter the private password." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (!passwordMatches(password)) {
    noteFailure(request);
    return Response.json(
      { status, error: "That password is not right." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const stats = await loadSiteStats();
  logSiteAnalyticsRequest("Site analytics report loaded", SeverityNumber.INFO, {
    route: "/api/site-analytics",
  });
  return Response.json({ status, stats }, { headers: { "Cache-Control": "no-store" } });
}
