"use client";

// Who may open the admin page. The email list stays on the server.
// A normal account never counts as an admin, even on this computer.

import { useEffect, useState } from "react";

type Check = { email: string; admin: boolean };

export function useAdmin(email: string | null) {
  const normalised = email?.trim().toLowerCase() ?? "";
  const [checked, setChecked] = useState<Check | null>(null);

  useEffect(() => {
    if (!normalised) return;
    let cancel = false;
    void fetch("/api/admin-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalised }),
    })
      .then(async (response) => {
        const body = (await response.json()) as { admin?: unknown };
        if (!cancel) setChecked({ email: normalised, admin: response.ok && body.admin === true });
      })
      .catch(() => {
        if (!cancel) setChecked({ email: normalised, admin: false });
      });
    return () => {
      cancel = true;
    };
  }, [normalised]);

  const serverKnown = checked?.email === normalised;
  return {
    ready: normalised === "" || serverKnown,
    admin: serverKnown && checked.admin === true,
  };
}
