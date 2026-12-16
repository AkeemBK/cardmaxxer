import { connection } from "next/server";
import { isListedAdmin } from "@/lib/admin-list";
import { analyticsStatus, loadSiteStats } from "@/lib/site-analytics";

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

  let email = "";
  try {
    const text = await request.text();
    if (text.length > 500) throw new Error("too long");
    const body = JSON.parse(text) as { email?: unknown };
    email = typeof body.email === "string" ? body.email : "";
  } catch {
    return Response.json({ status, error: "The request could not be read." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (!(await isListedAdmin(email))) {
    return Response.json(
      { status, error: "Only an admin can see these numbers." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const stats = await loadSiteStats();
  return Response.json({ status, stats }, { headers: { "Cache-Control": "no-store" } });
}
