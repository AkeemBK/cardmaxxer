// Turns a Google Sheets connector dump (spreadsheets.get with grid data) into
// one JSON file per tab in data/raw/. data/raw/ is git-ignored: the raw Sheet
// stays private and is never uploaded to GitHub.
// Usage: node scripts/extract-sheet-dump.mjs <path-to-dump.txt>
import fs from "node:fs";
import path from "node:path";

const dumpPath = process.argv[2];
if (!dumpPath) {
  console.error("Usage: node scripts/extract-sheet-dump.mjs <dump file>");
  process.exit(1);
}
const dump = JSON.parse(fs.readFileSync(dumpPath, "utf8"));
const sheets = (dump.content ?? dump).sheets;
const outDir = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "data", "raw");
fs.mkdirSync(outDir, { recursive: true });

for (const sheet of sheets) {
  const title = sheet.properties.title;
  const rows = (sheet.data?.[0]?.rowData ?? []).map((r) =>
    (r.values ?? []).map((c) => (c.formattedValue ?? "").trim()),
  );
  const header = rows[0] ?? [];
  const records = [];
  rows.slice(1).forEach((cells, i) => {
    if (cells.every((c) => c === "")) return;
    const rec = { _row: i + 2 };
    header.forEach((h, j) => {
      if (h) rec[h] = cells[j] ?? "";
    });
    // Keep any values sitting in columns with no header, so they can be reported.
    cells.forEach((c, j) => {
      if (c && !header[j]) rec[`_unnamed_col_${j + 1}`] = c;
    });
    records.push(rec);
  });
  fs.writeFileSync(path.join(outDir, `${title}.json`), JSON.stringify({ header, records }, null, 1));
  console.log(`${title}: ${records.length} rows`);
}
