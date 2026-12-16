// The public site does not include this list.
// Opening the admin page asks for one email and gets yes or no.
// A signed-in admin can read the list. There is no password.

import { normaliseAdminEmail } from "@/lib/admin-email";
import { mergedAdminEmails } from "@/lib/admin-list-store";

export async function isListedAdmin(email: unknown) {
  const normalised = normaliseAdminEmail(email);
  if (!normalised) return false;
  const listed = await mergedAdminEmails();
  return listed.includes(normalised);
}