"use client";

// Wallet, points, point values, and offers for the signed-in person.
// Saved in Supabase. The old browser copy is read only to move it across once.

import { canAccess, type PersonalPromo } from "@/lib/access-rules";
import { getSupabase } from "@/lib/supabase";

const EVENT = "cardmaxxer-personal-change";
const MIGRATED = "cardmaxxer.supabase.migrated.v1";

export type PersonalData = {
  userId: string;
  email: string;
  cardIds: string[];
  points: Record<string, number>;
  pointValues: Record<string, number>;
  promos: PersonalPromo[];
};

let cache: PersonalData | null = null;
let loadingEmail = "";
let loadPromise: Promise<void> | null = null;

function notify() {
  window.dispatchEvent(new Event(EVENT));
}

export function subscribePersonal(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

export function readPersonalCache() {
  return cache;
}

export function clearPersonalCache() {
  cache = null;
  loadingEmail = "";
  loadPromise = null;
  notify();
}

function promoFromRow(row: {
  id: string;
  card_id: string;
  merchant_id: string;
  percent: number | string;
  kind: string | null;
  expires_on: string | null;
  updated_at: string;
}): PersonalPromo {
  return {
    id: row.id,
    cardId: row.card_id,
    merchantId: row.merchant_id,
    percent: Number(row.percent),
    kind: row.kind === "points" ? "points" : "cashback",
    expiresOn: row.expires_on,
    updatedAt: row.updated_at,
  };
}

async function currentUser(email: string) {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  const authId = auth.user?.id;
  if (!authId) return null;
  const { data, error } = await supabase.from("users").select("id, email").eq("auth_id", authId).maybeSingle();
  if (error || !data) return null;
  if (String(data.email).toLowerCase() !== email) return null;
  return { supabase, userId: data.id as string };
}

async function loadFromCloud(email: string): Promise<PersonalData | null> {
  const current = await currentUser(email);
  if (!current) return null;
  const { supabase, userId } = current;
  const [wallet, points, values, promos] = await Promise.all([
    supabase.from("wallets").select("card_ids").eq("user_id", userId).maybeSingle(),
    supabase.from("point_balances").select("program_id, balance").eq("user_id", userId),
    supabase.from("point_values").select("program_id, pence").eq("user_id", userId),
    supabase.from("promos").select("id, card_id, merchant_id, percent, kind, expires_on, updated_at").eq("user_id", userId),
  ]);
  if (wallet.error || points.error || values.error || promos.error) return null;
  const pointMap: Record<string, number> = {};
  for (const row of points.data ?? []) pointMap[row.program_id] = Number(row.balance);
  const valueMap: Record<string, number> = {};
  for (const row of values.data ?? []) valueMap[row.program_id] = Number(row.pence);
  return {
    userId,
    email,
    cardIds: Array.isArray(wallet.data?.card_ids) ? wallet.data.card_ids.filter((id: unknown): id is string => typeof id === "string") : [],
    points: pointMap,
    pointValues: valueMap,
    promos: (promos.data ?? []).map(promoFromRow),
  };
}

function readLocalJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function localCopy(email: string) {
  const wallet = readLocalJson(`cardmaxxer.wallet.v1:${email}`);
  const pointsAll = readLocalJson("cardmaxxer.points.v1");
  const valuesAll = readLocalJson("cardmaxxer.point-values.v1");
  const promosAll = readLocalJson("cardmaxxer.promos.v1");
  const points =
    pointsAll && typeof pointsAll === "object" && !Array.isArray(pointsAll)
      ? ((pointsAll as Record<string, Record<string, number>>)[email] ?? {})
      : {};
  const pointValues =
    valuesAll && typeof valuesAll === "object" && !Array.isArray(valuesAll)
      ? ((valuesAll as Record<string, Record<string, number>>)[email] ?? {})
      : {};
  const promos =
    promosAll && typeof promosAll === "object" && !Array.isArray(promosAll) && Array.isArray((promosAll as Record<string, unknown>)[email])
      ? ((promosAll as Record<string, PersonalPromo[]>)[email] ?? [])
      : [];
  return {
    cardIds: Array.isArray(wallet) ? wallet.filter((id): id is string => typeof id === "string") : [],
    points,
    pointValues,
    promos,
  };
}

function cloudIsEmpty(data: PersonalData) {
  return data.cardIds.length === 0 && Object.keys(data.points).length === 0 && Object.keys(data.pointValues).length === 0 && data.promos.length === 0;
}

function alreadyMigrated(email: string) {
  try {
    return window.localStorage.getItem(MIGRATED) === email;
  } catch {
    return false;
  }
}

function markMigrated(email: string) {
  try {
    window.localStorage.setItem(MIGRATED, email);
  } catch {
    // The next sign-in can try the copy again if this browser cannot save the mark.
  }
}

async function writeCloud(data: PersonalData) {
  const supabase = getSupabase();
  if (!supabase) return false;
  const wallet = await supabase.from("wallets").upsert({ user_id: data.userId, card_ids: data.cardIds });
  if (wallet.error) return false;
  const pointRows = Object.entries(data.points).map(([program_id, balance]) => ({ user_id: data.userId, program_id, balance }));
  const valueRows = Object.entries(data.pointValues).map(([program_id, pence]) => ({ user_id: data.userId, program_id, pence }));
  const promoRows = data.promos.map((promo) => ({
    id: promo.id,
    user_id: data.userId,
    card_id: promo.cardId,
    merchant_id: promo.merchantId,
    percent: promo.percent,
    kind: promo.kind === "points" ? "points" : "cashback",
    expires_on: promo.expiresOn,
    updated_at: promo.updatedAt,
  }));
  if (pointRows.length) {
    const saved = await supabase.from("point_balances").upsert(pointRows);
    if (saved.error) return false;
  }
  if (valueRows.length) {
    const saved = await supabase.from("point_values").upsert(valueRows);
    if (saved.error) return false;
  }
  if (promoRows.length) {
    const saved = await supabase.from("promos").upsert(promoRows);
    if (saved.error) return false;
  }
  return true;
}

/** Load this person's saved data. If the cloud copy is empty, move the old browser copy across once. */
export async function ensurePersonal(email: string) {
  if (cache?.email === email) return cache;
  if (loadPromise && loadingEmail === email) {
    await loadPromise;
    return cache;
  }
  loadingEmail = email;
  loadPromise = (async () => {
    const loaded = await loadFromCloud(email);
    if (!loaded) {
      cache = null;
      notify();
      return;
    }
    if (!alreadyMigrated(email) && cloudIsEmpty(loaded)) {
      const local = localCopy(email);
      const hasLocal =
        local.cardIds.length > 0 ||
        Object.keys(local.points).length > 0 ||
        Object.keys(local.pointValues).length > 0 ||
        local.promos.length > 0;
      if (hasLocal) {
        const moved = { ...loaded, ...local };
        const saved = await writeCloud(moved);
        if (saved) {
          cache = moved;
          markMigrated(email);
          notify();
          return;
        }
      } else {
        markMigrated(email);
      }
    }
    cache = loaded;
    notify();
  })();
  await loadPromise;
  return cache;
}

export async function saveWallet(email: string, cardIds: string[]) {
  if (!canAccess({ email }, email, "write", "wallet")) return false;
  const data = await ensurePersonal(email);
  const supabase = getSupabase();
  if (!data || !supabase) return false;
  const next = [...new Set(cardIds)];
  const saved = await supabase.from("wallets").upsert({ user_id: data.userId, card_ids: next });
  if (saved.error) return false;
  cache = { ...data, cardIds: next };
  notify();
  return true;
}

export async function savePoints(email: string, programId: string, value: number | null) {
  if (!canAccess({ email }, email, "write", "points")) return false;
  const data = await ensurePersonal(email);
  const supabase = getSupabase();
  if (!data || !supabase) return false;
  if (value === null) {
    const removed = await supabase.from("point_balances").delete().eq("user_id", data.userId).eq("program_id", programId);
    if (removed.error) return false;
  } else {
    const saved = await supabase.from("point_balances").upsert({ user_id: data.userId, program_id: programId, balance: value });
    if (saved.error) return false;
  }
  const points = { ...data.points };
  if (value === null) delete points[programId];
  else points[programId] = value;
  cache = { ...data, points };
  notify();
  return true;
}

export async function savePointValue(email: string, programId: string, pence: number | null) {
  if (!canAccess({ email }, email, "write", "pointValue")) return false;
  const data = await ensurePersonal(email);
  const supabase = getSupabase();
  if (!data || !supabase) return false;
  if (pence === null) {
    const removed = await supabase.from("point_values").delete().eq("user_id", data.userId).eq("program_id", programId);
    if (removed.error) return false;
  } else {
    const saved = await supabase.from("point_values").upsert({ user_id: data.userId, program_id: programId, pence });
    if (saved.error) return false;
  }
  const pointValues = { ...data.pointValues };
  if (pence === null) delete pointValues[programId];
  else pointValues[programId] = pence;
  cache = { ...data, pointValues };
  notify();
  return true;
}

export async function savePromos(email: string, promos: PersonalPromo[]) {
  if (!canAccess({ email }, email, "write", "promo")) return false;
  const data = await ensurePersonal(email);
  const supabase = getSupabase();
  if (!data || !supabase) return false;
  const keep = new Set(promos.map((promo) => promo.id));
  const removedIds = data.promos.filter((promo) => !keep.has(promo.id)).map((promo) => promo.id);
  if (removedIds.length) {
    const removed = await supabase.from("promos").delete().eq("user_id", data.userId).in("id", removedIds);
    if (removed.error) return false;
  }
  if (promos.length) {
    const saved = await supabase.from("promos").upsert(
      promos.map((promo) => ({
        id: promo.id,
        user_id: data.userId,
        card_id: promo.cardId,
        merchant_id: promo.merchantId,
        percent: promo.percent,
        kind: promo.kind === "points" ? "points" : "cashback",
        expires_on: promo.expiresOn,
        updated_at: promo.updatedAt,
      })),
    );
    if (saved.error) return false;
  }
  cache = { ...data, promos };
  notify();
  return true;
}
