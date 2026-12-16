import { connection } from "next/server";
import { normaliseAdminEmail } from "@/lib/admin-email";
import { isListedAdmin } from "@/lib/admin-list";
import {
  bootstrapAdminEmails,
  mergedAdminEmails,
  readStoredAdminEmails,
  storageKind,
  writeStoredAdminEmails,
} from "@/lib/admin-list-store";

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
  return Response.json({ storage: storageKind() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  await connection();

  let action: "list" | "add" | "remove" = "list";
  let email = "";
  let actorEmail = "";
  try {
    const text = await request.text();
    if (text.length > 4000) throw new Error("too long");
    const body = JSON.parse(text) as {
      action?: unknown;
      email?: unknown;
      actorEmail?: unknown;
    };
    action = body.action === "add" || body.action === "remove" ? body.action : "list";
    email = typeof body.email === "string" ? body.email : "";
    actorEmail = typeof body.actorEmail === "string" ? body.actorEmail : "";
  } catch {
    return Response.json({ error: "The request could not be read." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const actor = normaliseAdminEmail(actorEmail);
  if (!actor || !(await isListedAdmin(actor))) {
    return Response.json(
      { error: "Only a signed-in admin can see this list." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (action === "list") {
    const emails = await describeListAsync();
    return Response.json({ storage: storageKind(), emails }, { headers: { "Cache-Control": "no-store" } });
  }

  const next = normaliseAdminEmail(email);
  if (!next) {
    return Response.json({ error: "Enter a valid email address." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const stored = await readStoredAdminEmails();
  const bootstrap = bootstrapAdminEmails();

  if (action === "add") {
    if (stored.includes(next) || bootstrap.includes(next)) {
      const emails = await describeListAsync();
      return Response.json({ storage: storageKind(), emails }, { headers: { "Cache-Control": "no-store" } });
    }
    try {
      await writeStoredAdminEmails([...stored, next]);
    } catch {
      return Response.json(
        { error: "The list could not be saved on this computer." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    const emails = await describeListAsync();
    return Response.json({ storage: storageKind(), emails }, { headers: { "Cache-Control": "no-store" } });
  }

  const mergedBefore = await mergedAdminEmails();
  if (mergedBefore.length <= 1) {
    return Response.json(
      { error: "At least one admin must stay on the list." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (bootstrap.includes(next) && !stored.includes(next)) {
    return Response.json(
      {
        error: "This address is on the starting list. Remove it from ADMIN_EMAILS in Vercel, then redeploy.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const afterStored = stored.filter((item) => item !== next);
  if (afterStored.length === stored.length) {
    return Response.json({ error: "That address is not on the list." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const mergedAfter = [...new Set([...bootstrap, ...afterStored])];
  if (mergedAfter.length < 1) {
    return Response.json(
      { error: "At least one admin must stay on the list." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    await writeStoredAdminEmails(afterStored);
  } catch {
    return Response.json(
      { error: "The list could not be saved on this computer." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const emails = await describeListAsync();
  return Response.json({ storage: storageKind(), emails }, { headers: { "Cache-Control": "no-store" } });
}
