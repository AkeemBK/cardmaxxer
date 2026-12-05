// Server only. Stored admin emails live in a private file on this computer. Bootstrap emails stay in ADMIN_EMAILS.

import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { normaliseAdminEmail } from "@/lib/admin-email";

const LOCAL_FILE = path.join(process.cwd(), "data", "admin-emails.json");

type Stored = { emails: string[] };

function unique(emails: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of emails) {
    const email = normaliseAdminEmail(item);
    if (!email || seen.has(email)) continue;
    seen.add(email);
    out.push(email);
  }
  return out.sort();
}

export function bootstrapAdminEmails() {
  return unique((process.env.ADMIN_EMAILS ?? "").split(","));
}

function parseStored(raw: string): string[] {
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object") return [];
    const emails = (value as Stored).emails;
    if (!Array.isArray(emails)) return [];
    return unique(emails);
  } catch {
    return [];
  }
}

export async function readStoredAdminEmails() {
  try {
    const raw = await readFile(LOCAL_FILE, "utf8");
    return parseStored(raw);
  } catch {
    return [];
  }
}

export async function writeStoredAdminEmails(emails: string[]) {
  await mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  const body: Stored = { emails: unique(emails) };
  await writeFile(LOCAL_FILE, JSON.stringify(body, null, 2), "utf8");
}

export async function mergedAdminEmails() {
  return unique([...bootstrapAdminEmails(), ...(await readStoredAdminEmails())]);
}

export function storageKind() {
  return "local" as const;
}
