// Server only. One private password hides site analytics and the admin email list.

import { timingSafeEqual } from "crypto";

export function adminPrivatePasswordReady() {
  return (process.env.ADMIN_ANALYTICS_PASSWORD ?? "").trim().length >= 12;
}

export function passwordMatches(given: string) {
  const expected = process.env.ADMIN_ANALYTICS_PASSWORD ?? "";
  if (expected.trim().length < 12) return false;
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    timingSafeEqual(right, right);
    return false;
  }
  return timingSafeEqual(left, right);
}