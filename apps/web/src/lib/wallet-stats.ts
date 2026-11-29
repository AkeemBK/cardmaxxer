"use client";

// Counts of wallets and points balances saved on this browser. Never sent anywhere.
// These are not counts of other people's visits.

import { useMemo, useSyncExternalStore } from "react";
import type { Program } from "@engine";
import { listAccountEmails } from "@/lib/account";
import { readAllPoints } from "@/lib/points";
import { readWalletIds } from "@/lib/wallet";

const EVENTS = ["cardmaxxer-account-change", "cardmaxxer-wallet-change", "cardmaxxer-points-change"];

const SIZE_LABELS = ["0 cards", "1 card", "2 cards", "3 cards", "4 cards", "5 cards", "6 or more"] as const;

export type ChartRow = { key: string; label: string; count: number };

export type WalletCharts = {
  accounts: number;
  sizes: ChartRow[];
  points: ChartRow[];
};

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  for (const event of EVENTS) window.addEventListener(event, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    for (const event of EVENTS) window.removeEventListener(event, onChange);
  };
}

function sizeBucket(count: number) {
  return Math.min(Math.max(count, 0), 6);
}

/** Accounts on this device, grouped by how many real cards are in the wallet, and by saved points type. */
export function buildWalletCharts(validIds: Set<string>, programs: Program[]): WalletCharts {
  const emails = [...new Set(listAccountEmails())];
  const sizes = [0, 0, 0, 0, 0, 0, 0];
  for (const email of emails) {
    const count = readWalletIds(email).filter((id) => validIds.has(id)).length;
    sizes[sizeBucket(count)] += 1;
  }

  const saved = readAllPoints();
  const points = programs
    .filter((program) => program.type === "points")
    .map((program) => {
      let count = 0;
      for (const email of emails) {
        const amount = saved[email]?.[program.id];
        if (typeof amount === "number" && amount > 0) count += 1;
      }
      return { key: program.id, label: program.name ?? program.id, count };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "en-GB"));

  return {
    accounts: emails.length,
    sizes: SIZE_LABELS.map((label, index) => ({ key: label, label, count: sizes[index] ?? 0 })),
    points,
  };
}

export function useWalletCharts(validIds: Set<string>, programs: Program[]) {
  const validKey = useMemo(() => [...validIds].sort().join("\n"), [validIds]);
  const programKey = useMemo(
    () =>
      programs
        .filter((program) => program.type === "points")
        .map((program) => `${program.id}\t${program.name ?? ""}`)
        .sort()
        .join("\n"),
    [programs],
  );

  const raw = useSyncExternalStore(
    subscribe,
    () => {
      const ids = new Set(validKey ? validKey.split("\n") : []);
      const pointsPrograms: Program[] = programKey
        ? programKey.split("\n").map((line) => {
            const tab = line.indexOf("\t");
            return { id: line.slice(0, tab), name: line.slice(tab + 1), type: "points", currency: null, conversions: [] };
          })
        : [];
      return JSON.stringify(buildWalletCharts(ids, pointsPrograms));
    },
    () => null,
  );

  const charts = useMemo(() => (raw ? (JSON.parse(raw) as WalletCharts) : null), [raw]);
  return { ready: raw !== null, charts };
}
