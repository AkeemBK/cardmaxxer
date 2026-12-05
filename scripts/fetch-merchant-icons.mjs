// Reads data/merchant-sites.mjs, checks each official website, and saves a small icon
// into apps/web/public/merchants. Shops that fail the check are left out, so the
// site shows a letter instead. Nothing is fetched while someone is using the site.
//
// Run from the repo root: node scripts/fetch-merchant-icons.mjs

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { aliases, domains, pages } from "../data/merchant-sites.mjs";
import { brandMatches, hostOk } from "./merchant-icon-match.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "apps", "web", "public", "merchants");
const MAP = path.join(ROOT, "apps", "web", "src", "lib", "merchant-logos.json");
const REPORT = path.join(ROOT, "data", "raw", "merchant-icon-report.txt");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const BLOCK = /just a moment|attention required|access denied|pardon our interruption|cloudflare|captcha|forbidden|not found|domain (is )?for sale|buy this domain|parked domain/i;

const merchants = JSON.parse(await readFile(path.join(ROOT, "data", "merchants.json"), "utf8")).merchants;
const byId = new Map(merchants.map((merchant) => [merchant.id, merchant.name]));

function decode(value) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match ? (match[2] ?? match[3] ?? match[4] ?? "") : "";
}

function titleOf(html) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const site = html.match(/<meta[^>]+property=["']og:site_name["'][^>]*>/i);
  const content = site ? attr(site[0], "content") : "";
  return decode(`${title ? title[1] : ""} ${content}`);
}

function linksOf(html, base) {
  const found = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = attr(tag, "rel");
    const href = attr(tag, "href");
    if (!rel || !href || href.startsWith("data:") || !/icon/i.test(rel)) continue;
    try {
      found.push({
        url: new URL(href, base).href,
        rel,
        sizes: attr(tag, "sizes"),
        type: attr(tag, "type"),
      });
    } catch {
      // Skip a broken icon address.
    }
  }
  return found;
}

function linkRank(link) {
  const rel = link.rel.toLowerCase();
  const href = link.url.toLowerCase();
  if (rel.includes("apple-touch")) return 100;
  if (href.endsWith(".svg") || link.type.includes("svg")) return 92;
  const size = Math.max(0, ...link.sizes.split(/[^\d]+/).map((part) => Number(part) || 0));
  if (size >= 64) return 80;
  if (rel.includes("icon")) return 55;
  return 20;
}

function sniff(buf) {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length >= 3 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "gif";
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
  if (buf.length >= 12 && buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") return "webp";
  if (buf.length >= 4 && buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) return "ico";
  const head = buf.slice(0, 240).toString("utf8").trim().toLowerCase();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) return "svg";
  return null;
}

function pixelSize(buf, kind) {
  if (kind === "png" && buf.length >= 24) return Math.min(buf.readUInt32BE(16), buf.readUInt32BE(20));
  if (kind === "gif" && buf.length >= 10) return Math.min(buf.readUInt16LE(6), buf.readUInt16LE(8));
  if (kind === "svg") return 128;
  return 0;
}

function rankImage(kind, buf) {
  if (buf.length < 80 || buf.length > 200_000) return -1;
  const px = pixelSize(buf, kind);
  if (px > 0 && px < 16) return -1;
  if (kind !== "svg" && kind !== "ico" && px === 0 && buf.length < 500) return -1;
  if (kind === "svg") return 1000;
  const sizeScore = Math.min(px || 32, 180);
  return Math.max(1, sizeScore - (buf.length > 40_000 ? 20 : 0));
}

async function get(url) {
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(12_000),
    headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,image/avif,image/webp,image/png,image/*,*/*;q=0.8" },
  });
  const buf = Buffer.from(await res.arrayBuffer());
  return { ok: res.ok, buf, finalUrl: res.url, type: res.headers.get("content-type") ?? "" };
}

const iconCache = new Map();

async function downloadIcon(url) {
  if (iconCache.has(url)) return iconCache.get(url);
  let result = null;
  try {
    const got = await get(url);
    const kind = sniff(got.buf);
    if (got.ok && kind && rankImage(kind, got.buf) >= 0) result = { kind, buf: got.buf, rank: rankImage(kind, got.buf) };
  } catch {
    result = null;
  }
  iconCache.set(url, result);
  return result;
}

async function openPage(domain, page) {
  const hosts = domain.startsWith("www.") ? [domain] : [domain, `www.${domain}`];
  let lastError = "error";
  for (const host of hosts) {
    try {
      return await get(`https://${host}${page}`);
    } catch (error) {
      lastError = error.name ?? "error";
    }
  }
  return { error: lastError };
}

async function one(id) {
  const name = byId.get(id);
  const domain = domains[id];
  if (!name || !domain) return { id, name, ok: false, reason: "missing shop or website" };
  const page = pages[id] ?? "/";
  const pageGot = await openPage(domain, page);
  if (pageGot.error) return { id, name, ok: false, reason: `could not open ${domain} (${pageGot.error})` };
  let finalHost = "";
  try {
    finalHost = new URL(pageGot.finalUrl).hostname;
  } catch {
    return { id, name, ok: false, reason: "bad final address" };
  }
  if (!hostOk(domain, finalHost)) return { id, name, ok: false, reason: `${domain} moved to ${finalHost}` };
  const html = pageGot.buf.slice(0, 400_000).toString("utf8");
  const readable = pageGot.ok && /<\s*html|<\s*title|<\s*link/i.test(html);
  const title = readable ? titleOf(html) : "";
  const named = aliases[id] ?? [];
  const titleOk = readable && !BLOCK.test(title) && brandMatches(name, domain, title, named);
  const domainOk = brandMatches(name, domain, "", named);
  if (!titleOk && !(domainOk && (!readable || BLOCK.test(title)))) {
    if (!readable) return { id, name, ok: false, reason: `no page at ${domain}` };
    return { id, name, ok: false, reason: `title did not match (${title.slice(0, 80)})` };
  }

  const origin = `https://${finalHost}`;
  const candidates = (titleOk ? linksOf(html, pageGot.finalUrl) : [])
    .sort((a, b) => linkRank(b) - linkRank(a))
    .slice(0, 4)
    .map((link) => link.url);
  for (const extra of [`${origin}/apple-touch-icon.png`, `${origin}/favicon.svg`, `${origin}/favicon.ico`]) {
    if (!candidates.includes(extra)) candidates.push(extra);
  }

  let best = null;
  for (const url of candidates) {
    const icon = await downloadIcon(url);
    if (icon && (!best || icon.rank > best.rank)) best = icon;
    if (best && best.rank >= 128) break;
  }
  if (!best) return { id, name, ok: false, reason: "no usable icon" };
  const file = `${id}.${best.kind === "jpg" ? "jpg" : best.kind}`;
  await writeFile(path.join(OUT, file), best.buf);
  return { id, name, ok: true, file, title, bytes: best.buf.length };
}

async function pool(items, limit, task) {
  const queue = [...items];
  const results = [];
  async function worker() {
    while (queue.length) {
      const item = queue.shift();
      results.push(await task(item));
    }
  }
  await Promise.all(Array.from({ length: limit }, () => worker()));
  return results;
}

const only = process.argv.slice(2);
const ids = Object.keys(domains).filter((id) => only.length === 0 || only.includes(id)).sort();
const unknown = ids.filter((id) => !byId.has(id));
if (unknown.length) {
  console.error(`Unknown shop ids: ${unknown.join(", ")}`);
  process.exit(1);
}

if (only.length === 0) await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await mkdir(path.dirname(REPORT), { recursive: true });

const results = await pool(ids, 8, one);
results.sort((a, b) => a.id.localeCompare(b.id));
const saved = only.length === 0 ? {} : JSON.parse(await readFile(MAP, "utf8"));
for (const result of results) {
  if (result.ok) saved[result.id] = `/merchants/${result.file}`;
  else delete saved[result.id];
}
await writeFile(MAP, `${JSON.stringify(saved, null, 2)}\n`);
const lines = results.map((result) =>
  result.ok
    ? `ok\t${result.id}\t${result.name}\t${result.bytes}\t${result.title}`
    : `no\t${result.id}\t${result.name}\t${result.reason}`,
);
await writeFile(REPORT, `${lines.join("\n")}\n`);
const yes = results.filter((result) => result.ok).length;
console.log(`Saved ${yes} shop icons. ${results.length - yes} shops will show a letter.`);
console.log(`Report: ${REPORT}`);
