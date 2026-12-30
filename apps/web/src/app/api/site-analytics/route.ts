import { connection } from "next/server";
import { analyticsStatus, loadSiteStats, passwordMatches, readAnalyticsDays } from "@/lib/site-analytics";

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

export async function GET() {
  await connection();
  return Response.json({ status: analyticsStatus() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  await connection();
  const status = analyticsStatus();
  if (status !== "ready") {
    return Response.json({ status }, { headers: { "Cache-Control": "no-store" } });
  }
  if (blocked(request)) {
    return Response.json(
      { status, error: "Too many tries. Wait a few minutes and try again." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  let password = "";
  let days = readAnalyticsDays(undefined);
  try {
    const text = await request.text();
    if (text.length > 2000) throw new Error("too long");
    const body = JSON.parse(text) as { password?: unknown; days?: unknown };
    password = typeof body.password === "string" ? body.password : "";
    days = readAnalyticsDays(body.days);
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

  const stats = await loadSiteStats(days);
  return Response.json({ status, stats }, { headers: { "Cache-Control": "no-store" } });
}
