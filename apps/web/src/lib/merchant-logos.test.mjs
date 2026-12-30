import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { aliases, domains, pages } from "../../../../data/merchant-sites.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const merchants = JSON.parse(readFileSync(path.join(root, "data", "merchants.json"), "utf8")).merchants;
const ids = new Set(merchants.map((merchant) => merchant.id));
const logos = JSON.parse(readFileSync(path.join(root, "apps", "web", "src", "lib", "merchant-logos.json"), "utf8"));

test("every listed website belongs to a real shop", () => {
  for (const id of Object.keys(domains)) {
    assert.ok(ids.has(id), `${id} is not a shop`);
    assert.match(domains[id], /^[a-z0-9.-]+\.[a-z]{2,}$/);
  }
  for (const id of Object.keys(aliases)) assert.ok(domains[id], `${id} has no website`);
  for (const id of Object.keys(pages)) {
    assert.ok(domains[id], `${id} has no website`);
    assert.ok(pages[id].startsWith("/"));
  }
});

test("every saved icon is a real image for a listed shop", () => {
  const kinds = {
    png: [0x89, 0x50, 0x4e, 0x47],
    gif: [0x47, 0x49, 0x46],
    jpg: [0xff, 0xd8],
    webp: [0x52, 0x49, 0x46, 0x46],
    ico: [0x00, 0x00, 0x01, 0x00],
    avif: null,
  };
  for (const [id, file] of Object.entries(logos)) {
    assert.ok(domains[id], `${id} is not a listed website`);
    assert.match(file, /^\/merchants\/M\d{4}\.(png|gif|jpg|webp|ico|svg|avif)$/);
    const full = path.join(root, "apps", "web", "public", file.replace(/^\//, ""));
    assert.ok(existsSync(full), `${file} is missing`);
    const stat = statSync(full);
    assert.ok(stat.size >= 80 && stat.size <= 200_000, `${file} is ${stat.size} bytes`);
    const buf = readFileSync(full);
    const ext = file.split(".").pop();
    if (ext === "svg") {
      assert.match(buf.slice(0, 200).toString("utf8").toLowerCase(), /<svg/);
    } else if (ext === "avif") {
      assert.equal(buf.slice(4, 8).toString(), "ftyp");
      assert.match(buf.slice(8, 12).toString(), /^(avif|avis)/);
    } else {
      const magic = kinds[ext];
      assert.ok(magic.every((byte, index) => buf[index] === byte), `${file} is not a ${ext}`);
    }
  }
});
