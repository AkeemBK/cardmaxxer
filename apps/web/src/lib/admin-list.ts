// Server only. The browser never receives this list. It asks, and gets yes or no for one email.

import { normaliseAdminEmail } from "@/lib/admin-email";
import { mergedAdminEmails } from "@/lib/admin-list-store";

export async function isListedAdmin(email: unknown) {
  const normalised = normaliseAdminEmail(email);
  if (!normalised) return false;
  const listed = await mergedAdminEmails();
  return listed.includes(normalised);
}