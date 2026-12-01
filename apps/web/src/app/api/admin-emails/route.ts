import { connection } from "next/server";
import { adminPrivatePasswordReady, passwordMatches } from "@/lib/admin-analytics-password";
import { normaliseAdminEmail } from "@/lib/admin-email";
import { isListedAdmin } from "@/lib/admin-list";
import {
  bootstrapAdminEmails,
  mergedAdminEmails,
  readStoredAdminEmails,
  storageKind,
  writeStoredAdminEmails,
} from "@/lib/admin-list-store";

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

type AdminEmailRow = { email: string; fromBootstrap: boolean };

async function describeListAsync(): Promise<AdminEmailRow[]> {
  const bootstrap = new Set(bootstrapAdminEmails());
  const merged = await mergedAdminEmails();
  const stored = new Set(await readStoredAdminEmails());
  return merged.map((email) => ({
    email,
    fromBootstrap: bootstrap.has(email) && !stored.has(email),
  }));
}

export async function GET() {
  await connection();
  const status = adminPrivatePasswordReady() ? "ready" : "password_missing";
  return Response.json({ status, storage: storageKind() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  await connection();
  const status = adminPrivatePasswordReady() ? "ready" : "password_missing";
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
  let action: "list" | "add" | "remove" = "list";
  let email = "";
  let actorEmail = "";
  try {
    const text = await request.text();
    if (text.length > 4000) throw new Error("too long");
    const body = JSON.parse(text) as {
      password?: unknown;
      action?: unknown;
      email?: unknown;
      actorEmail?: unknown;
    };
    password = typeof body.password === "string" ? body.password : "";
    action = body.action === "add" || body.action === "remove" ? body.action : "list";
    email = typeof body.email === "string" ? body.email : "";
    actorEmail = typeof body.actorEmail === "string" ? body.actorEmail : "";
  } catch {
    return Response.json({ status, error: "The request could not be read." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (!passwordMatches(password)) {
    noteFailure(request);
    return Response.json({ status, error: "That password is not right." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const actor = normaliseAdminEmail(actorEmail);
  if (!actor || !(await isListedAdmin(actor))) {
    return Response.json(
      { status, error: "Only a signed-in admin can change this list." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "list") {
    const emails = await describeListAsync();
    return Response.json({ status, storage: storageKind(), emails }, { headers: { "Cache-Control": "no-store" } });
  }

  const next = normaliseAdminEmail(email);
  if (!next) {
    return Response.json({ status, error: "Enter a valid email address." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const stored = await readStoredAdminEmails();
  const bootstrap = bootstrapAdminEmails();

  if (action === "add") {
    if (stored.includes(next) || bootstrap.includes(next)) {
      const emails = await describeListAsync();
      return Response.json({ status, storage: storageKind(), emails }, { headers: { "Cache-Control": "no-store" } });
    }
    try {
      await writeStoredAdminEmails([...stored, next]);
    } catch {
      return Response.json(
        { status, error: "The list could not be saved on this computer." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    const emails = await describeListAsync();
    return Response.json({ status, storage: storageKind(), emails }, { headers: { "Cache-Control": "no-store" } });
  }

  const mergedBefore = await mergedAdminEmails();
  if (mergedBefore.length <= 1) {
    return Response.json(
      { status, error: "At least one admin must stay on the list." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (bootstrap.includes(next) && !stored.includes(next)) {
    return Response.json(
      {
        status,
        error: "This address is in the Vercel bootstrap list. Remove it from ADMIN_EMAILS there, then redeploy.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const afterStored = stored.filter((item) => item !== next);
  if (afterStored.length === stored.length) {
    return Response.json({ status, error: "That address is not on the list." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const mergedAfter = [...new Set([...bootstrap, ...afterStored])];
  if (mergedAfter.length < 1) {
    return Response.json(
      { status, error: "At least one admin must stay on the list." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    await writeStoredAdminEmails(afterStored);
  } catch {
    return Response.json(
      { status, error: "The list could not be saved on this computer." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const emails = await describeListAsync();
  return Response.json({ status, storage: storageKind(), emails }, { headers: { "Cache-Control": "no-store" } });
}