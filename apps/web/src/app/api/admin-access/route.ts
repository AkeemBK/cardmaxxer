import { connection } from "next/server";
import { isListedAdmin } from "@/lib/admin-list";

const checks = new Map<string, number[]>();

function caller(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  return forwarded.split(",")[0]?.trim() || "local";
}

function blocked(request: Request) {
  const now = Date.now();
  const recent = (checks.get(caller(request)) ?? []).filter((time) => now - time < 10 * 60 * 1000);
  checks.set(caller(request), recent);
  return recent.length >= 60;
}

function noteCheck(request: Request) {
  const key = caller(request);
  const recent = checks.get(key) ?? [];
  recent.push(Date.now());
  checks.set(key, recent);
}

export async function POST(request: Request) {
  await connection();
  if (blocked(request)) {
    return Response.json({ admin: false }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }
  noteCheck(request);

  let email: unknown = "";
  try {
    const text = await request.text();
    if (text.length > 500) throw new Error("too long");
    const body = JSON.parse(text) as { email?: unknown };
    email = body.email;
  } catch {
    return Response.json({ admin: false }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const admin = await isListedAdmin(email);
  return Response.json({ admin }, { headers: { "Cache-Control": "no-store" } });
}
