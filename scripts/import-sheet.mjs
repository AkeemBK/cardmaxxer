// Converts the private copy of the Google Sheet (data/raw/*.json, made by
// extract-sheet-dump.mjs) into the files the website reads:
//   data/cards.json, data/merchants.json, data/programs.json   (public)
//   data/raw/import-report.md                                  (private problems list)
//
// Rules this script follows (see CLAUDE.md):
// - Never guess. A blank or unreadable value becomes null, which the app shows as "unknown".
// - Never silently fix. Anything odd is listed in the report with tab, row and column.
//
// Usage: node scripts/import-sheet.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const RAW = path.join(ROOT, "data", "raw");
const OUT = path.join(ROOT, "data");
const TODAY = new Date().toISOString().slice(0, 10);

// ---------- helpers ----------
const issues = [];
/** severity: "blocks" (stops a correct recommendation), "fix" (should fix), "info" (worth knowing) */
function issue(severity, tab, row, column, problem, fix) {
  issues.push({ severity, tab, row, column, problem, fix });
}

function load(tab) {
  const file = path.join(RAW, `${tab}.json`);
  if (!fs.existsSync(file)) {
    console.error(`Missing ${file}. Run extract-sheet-dump.mjs first.`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

const blank = (v) => v === undefined || v === null || String(v).trim() === "";
const text = (v) => (blank(v) ? null : String(v).trim());

/**
 * Read a number. Blank -> null (unknown). Unreadable -> null + report.
 * percentSign: what a trailing "%" means for this column.
 *   "percentPoints": the column holds percent numbers (2.99 means 2.99%), so "2.99%" -> 2.99
 *   "fraction": the column holds fractions (0.01 means 1%), so "1%" -> 0.01
 */
function num(v, tab, row, column, percentSign = null) {
  if (blank(v)) return null;
  let s = String(v).trim().replace(/,/g, "").replace(/^£/, "");
  let hasPct = false;
  if (s.endsWith("%")) {
    hasPct = true;
    s = s.slice(0, -1).trim();
  }
  const n = Number(s);
  if (!Number.isFinite(n)) {
    issue("fix", tab, row, column, `"${v}" is not a number, so it's treated as unknown.`, "Enter a plain number, or leave blank if unknown.");
    return null;
  }
  if (hasPct) {
    if (percentSign === "fraction") {
      issue("fix", tab, row, column, `"${v}" is written with a % sign, but other rows in this column use fractions (e.g. 0.01 for 1%). Read as ${n / 100}.`, `Write it as ${n / 100} to match the other rows.`);
      return n / 100;
    }
    if (percentSign === "percentPoints") {
      issue("info", tab, row, column, `"${v}" has a % sign; other rows use plain numbers (e.g. 2.99). Read as ${n}.`, `Write it as ${n} to match the other rows.`);
      return n;
    }
    issue("fix", tab, row, column, `"${v}" has an unexpected % sign, so it's treated as unknown.`, "Enter a plain number.");
    return null;
  }
  return n;
}

function date(v, tab, row, column) {
  if (blank(v)) return null;
  const s = String(v).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) {
    issue("fix", tab, row, column, `"${s}" isn't a date in YYYY-MM-DD format, so it's treated as unknown.`, "Use YYYY-MM-DD, e.g. 2026-11-28.");
    return null;
  }
  return s;
}

function bool(v, tab, row, column) {
  if (blank(v)) return null;
  const s = String(v).trim().toUpperCase();
  if (s === "TRUE") return true;
  if (s === "FALSE") return false;
  issue("fix", tab, row, column, `"${v}" should be TRUE or FALSE.`, "Use TRUE or FALSE.");
  return null;
}

function url(v, tab, row, column) {
  if (blank(v)) return null;
  const s = String(v).trim();
  if (!/^https?:\/\/\S+$/.test(s)) {
    issue("fix", tab, row, column, `"${s}" isn't a web link.`, "Paste the full link starting with https://");
    return null;
  }
  return s;
}

function reportUnnamed(tabName, records) {
  for (const r of records) {
    for (const k of Object.keys(r)) {
      if (k.startsWith("_unnamed_col_")) {
        issue("fix", tabName, r._row, `column ${k.replace("_unnamed_col_", "")} (no header)`, `Has a value ("${String(r[k]).slice(0, 60)}") in a column with no header. This row looks misplaced.`, "Move this data to the right tab, or delete it.");
      }
    }
  }
}

function checkDuplicates(tabName, records, idCol) {
  const seen = new Map();
  for (const r of records) {
    const id = r[idCol];
    if (blank(id)) {
      issue("blocks", tabName, r._row, idCol, "ID is blank, so this row can't be linked to anything.", `Fill in ${idCol}.`);
      continue;
    }
    if (seen.has(id)) issue("blocks", tabName, r._row, idCol, `ID "${id}" is used twice (also row ${seen.get(id)}).`, "Give each row a unique ID.");
    else seen.set(id, r._row);
  }
}

// ---------- load ----------
const T = {};
for (const tab of [
  "Cards", "Reward_Programs", "Reward_Rules", "Rule_Conditions", "Merchants", "Caps_Resets",
  "Benefits", "Conversions", "Sources", "Account_Products", "Card_Relationships", "Memberships",
  "Events", "Eligibility_Rules", "Eligibility_Conditions", "Categories",
]) {
  if (tab === "Categories" && !fs.existsSync(path.join(RAW, "Categories.json"))) {
    T[tab] = { header: [], records: [] }; // optional tab
    continue;
  }
  T[tab] = load(tab);
  reportUnnamed(tab, T[tab].records);
}
const R = (tab) => T[tab].records;

checkDuplicates("Cards", R("Cards"), "card_id");
checkDuplicates("Reward_Programs", R("Reward_Programs"), "reward_program_id");
checkDuplicates("Reward_Rules", R("Reward_Rules"), "rule_id");
checkDuplicates("Rule_Conditions", R("Rule_Conditions"), "condition_id");
checkDuplicates("Merchants", R("Merchants"), "merchant_id");
checkDuplicates("Sources", R("Sources"), "source_id");
checkDuplicates("Benefits", R("Benefits"), "benefit_id");
checkDuplicates("Caps_Resets", R("Caps_Resets"), "cap_reset_id");

const cardIds = new Set(R("Cards").map((r) => r.card_id));
const programIds = new Set(R("Reward_Programs").map((r) => r.reward_program_id));
const ruleIds = new Set(R("Reward_Rules").map((r) => r.rule_id));
const membershipIds = new Set(R("Memberships").map((r) => r.membership_id));
const eventIds = new Set(R("Events").map((r) => r.event_id));
const accountIds = new Set(R("Account_Products").map((r) => r.account_product_id));
const merchantIds = new Set(R("Merchants").map((r) => r.merchant_id));
const merchantColumns = new Set(T.Merchants.header);

function mustExist(set, id, tab, row, column, what) {
  if (blank(id)) return;
  if (!set.has(id)) issue("blocks", tab, row, column, `"${id}" doesn't match any ${what}.`, `Correct the ID, or add the missing ${what}.`);
}

// ---------- sources ----------
const sourcesByCard = new Map();
const sourcesByRule = new Map();
for (const s of R("Sources")) {
  const tab = "Sources", row = s._row;
  // Founder decision 2026-12-05: user-supplied evidence (e.g. screenshots) is private research,
  // kept in the Sheet but never shown on the site and never flagged for a missing link.
  if (text(s.source_type) === "user_supplied") continue;
  // card_id can list several cards, comma-separated, for a page that covers them all (e.g. Amex foreign fees).
  const srcCardIds = blank(s.card_id) ? [] : String(s.card_id).split(",").map((x) => x.trim()).filter(Boolean);
  for (const id of srcCardIds) mustExist(cardIds, id, tab, row, "card_id", "card in the Cards tab");
  if (!blank(s.rule_id) && !ruleIds.has(s.rule_id)) {
    issue("fix", tab, row, "rule_id", `"${String(s.rule_id).slice(0, 60)}" doesn't match any rule in Reward_Rules.`, "Put a rule_id from Reward_Rules here, or leave blank for a card-level source.");
  }
  const src = {
    id: s.source_id,
    type: text(s.source_type),
    url: url(s.source_url, tab, row, "source_url"),
    title: text(s.source_title),
    published: date(s.published_date, tab, row, "published_date"),
    last_checked: date(s.last_checked, tab, row, "last_checked"),
    status: text(s.verification_status),
    notes: text(s.evidence_notes),
  };
  if (!src.url) issue("blocks", tab, row, "source_url", "No usable link, so this source can't be shown to users.", "Add the issuer page link.");
  if (!src.last_checked) issue("blocks", tab, row, "last_checked", "No last-checked date.", "Add the date you last checked the page (YYYY-MM-DD).");
  if (src.status && src.status !== "verified") {
    issue("info", tab, row, "verification_status", `Marked "${src.status}". The app will show a warning next to anything relying on it.`, "Re-check the source and update the status when resolved.");
  }
  if (!src.status) issue("fix", tab, row, "verification_status", "Blank.", "Set to verified, needs_review, conflicting or expired.");
  const ruleKey = ruleIds.has(s.rule_id) ? s.rule_id : null;
  if (ruleKey) {
    if (!sourcesByRule.has(ruleKey)) sourcesByRule.set(ruleKey, []);
    sourcesByRule.get(ruleKey).push(src);
  } else {
    for (const id of srcCardIds.filter((x) => cardIds.has(x))) {
      if (!sourcesByCard.has(id)) sourcesByCard.set(id, []);
      sourcesByCard.get(id).push(src);
    }
  }
}

// ---------- programs + conversions ----------
const conversionsByProgram = new Map();
for (const c of R("Conversions")) {
  const tab = "Conversions", row = c._row;
  mustExist(programIds, c.from_program_id, tab, row, "from_program_id", "programme in Reward_Programs");
  mustExist(programIds, c.to_program_id, tab, row, "to_program_id", "programme in Reward_Programs");
  const from = num(c.from_units, tab, row, "from_units");
  const to = num(c.to_units, tab, row, "to_units");
  let pencePerUnit = null;
  if (c.to_program_id === "cashback_gbp" && from && to !== null) pencePerUnit = (to * 100) / from;
  const conv = {
    id: c.conversion_id,
    to_program_id: c.to_program_id,
    from_units: from,
    to_units: to,
    pence_per_unit: pencePerUnit,
    type: text(c.conversion_type),
    // Optional column: which cards this value applies to (comma-separated card_ids). Blank = all cards.
    card_ids: blank(c.card_ids) ? null : String(c.card_ids).split(",").map((x) => x.trim()).filter(Boolean),
    effective_date: date(c.effective_date, tab, row, "effective_date"),
    end_date: date(c.end_date, tab, row, "end_date"),
    notes: text(c.notes),
  };
  if (!T.Conversions.header.includes("card_ids") && /only/i.test(c.notes ?? "")) {
    issue("blocks", tab, row, "(new column) card_ids", `This value seems to apply only to some cards (notes say: "${String(c.notes).slice(0, 80)}..."), but there's no way to say which. The app will use it for every card earning ${c.from_program_id}.`, "Add a card_ids column to Conversions and list the card_ids it applies to (comma-separated). Leave blank where it applies to all cards.");
  }
  if (!conversionsByProgram.has(c.from_program_id)) conversionsByProgram.set(c.from_program_id, []);
  conversionsByProgram.get(c.from_program_id).push(conv);
}

const programs = R("Reward_Programs").map((p) => {
  const convs = conversionsByProgram.get(p.reward_program_id) ?? [];
  const isGbpCash = p.reward_program_id === "cashback_gbp";
  if (!isGbpCash && p.reward_type === "points" && convs.length === 0) {
    issue("info", "Conversions", `new row for ${p.reward_program_id}`, "from_program_id", `No £ value for "${p.reward_program_id}" (${p.program_name}). Cards earning these points will show "value unknown" and rank below cards with known values.`, "If you want these ranked, add a Conversions row with the value you're confident in and its source.");
  }
  return {
    id: p.reward_program_id,
    name: text(p.program_name),
    type: text(p.reward_type),
    currency: text(p.reward_currency),
    notes: text(p.notes),
    conversions: convs,
  };
});

// ---------- rules, conditions, caps ----------
const conditionsByRule = new Map();
const categoryIdsUsed = new Map(); // category_id -> [rule ids]
for (const c of R("Rule_Conditions")) {
  const tab = "Rule_Conditions", row = c._row;
  mustExist(ruleIds, c.rule_id, tab, row, "rule_id", "rule in Reward_Rules");
  if (blank(c.operator) || /#ERROR|#REF|#N\/A|#VALUE/.test(c.operator)) {
    issue("blocks", tab, row, "operator", `Operator is "${c.operator || "blank"}", so this condition can't be checked.`, 'Enter an operator such as "=", ">=", "<=" or "<>". If this is a formula, check what it refers to.');
  }
  if (!blank(c.membership_id)) mustExist(membershipIds, c.membership_id, tab, row, "membership_id", "membership in Memberships");
  if (!blank(c.event_id)) mustExist(eventIds, c.event_id, tab, row, "event_id", "event in Events");
  if (!blank(c.merchant_id) && !merchantIds.has(c.merchant_id) && !merchantColumns.has(c.merchant_id)) {
    issue("fix", tab, row, "merchant_id", `"${c.merchant_id}" isn't a merchant ID or a Merchants column.`, "Use a merchant_id from Merchants (e.g. M0063), or a Merchants column name.");
  }
  if (!blank(c.category_id)) {
    if (!categoryIdsUsed.has(c.category_id)) categoryIdsUsed.set(c.category_id, new Set());
    categoryIdsUsed.get(c.category_id).add(c.rule_id);
  }
  const cond = {
    id: c.condition_id,
    group: text(c.condition_group),
    logic: text(c.condition_logic),
    type: text(c.condition_type),
    operator: blank(c.operator) || /^#/.test(c.operator) ? null : c.operator,
    value_1: text(c.value_1),
    value_2: text(c.value_2),
    unit: text(c.unit),
    mcc: text(c.mcc),
    mcc_network: text(c.mcc_network),
    category_id: text(c.category_id),
    merchant_id: text(c.merchant_id),
    membership_id: text(c.membership_id),
    event_id: text(c.event_id),
    notes: text(c.condition_notes),
  };
  if (!conditionsByRule.has(c.rule_id)) conditionsByRule.set(c.rule_id, []);
  conditionsByRule.get(c.rule_id).push(cond);
}

const capsByRule = new Map();
const capsByCard = new Map();
for (const c of R("Caps_Resets")) {
  const tab = "Caps_Resets", row = c._row;
  mustExist(cardIds, c.card_id, tab, row, "card_id", "card in the Cards tab");
  if (!blank(c.rule_id)) mustExist(ruleIds, c.rule_id, tab, row, "rule_id", "rule in Reward_Rules");
  const cap = {
    id: c.cap_reset_id,
    type: text(c.cap_type),
    amount: num(c.cap_amount, tab, row, "cap_amount"),
    unit: text(c.cap_unit),
    reset_frequency: text(c.reset_frequency),
    reset_type: text(c.reset_type),
    reset_reference: text(c.reset_reference),
    notes: text(c.notes),
  };
  if (cap.amount === null) issue("blocks", tab, row, "cap_amount", "Cap amount is blank.", "Enter the cap amount.");
  if (!cap.reset_frequency) issue("fix", tab, row, "reset_frequency", "Blank, so we can't tell when the cap resets.", "Enter monthly, annual or rolling.");
  if (!blank(c.rule_id)) {
    if (!capsByRule.has(c.rule_id)) capsByRule.set(c.rule_id, []);
    capsByRule.get(c.rule_id).push(cap);
  } else {
    if (!capsByCard.has(c.card_id)) capsByCard.set(c.card_id, []);
    capsByCard.get(c.card_id).push(cap);
  }
}

const EVERYDAY_TYPES = new Set(["base", "tier", "category", "merchant"]);
const rulesByCard = new Map();
for (const r of R("Reward_Rules")) {
  const tab = "Reward_Rules", row = r._row;
  mustExist(cardIds, r.card_id, tab, row, "card_id", "card in the Cards tab");
  mustExist(programIds, r.reward_program_id, tab, row, "reward_program_id", "programme in Reward_Programs");
  const userInput = r.calculation_method === "user_input_required";
  let rate = num(r.reward_rate, tab, row, "reward_rate", r.rate_unit === "cashback_percent" ? "fraction" : null);
  const rule = {
    id: r.rule_id,
    name: text(r.rule_name),
    type: text(r.rule_type),
    program_id: text(r.reward_program_id),
    rate,
    rate_unit: text(r.rate_unit),
    spend_basis: text(r.spend_basis),
    priority: num(r.priority, tab, row, "priority"),
    stacking: text(r.stacking_behavior),
    start_date: date(r.start_date, tab, row, "start_date"),
    end_date: date(r.end_date, tab, row, "end_date"),
    active: bool(r.active, tab, row, "active"),
    calculation_method: text(r.calculation_method),
    rate_source: text(r.rate_source),
    notes: text(r.rule_notes),
    conditions: conditionsByRule.get(r.rule_id) ?? [],
    caps: capsByRule.get(r.rule_id) ?? [],
    sources: sourcesByRule.get(r.rule_id) ?? [],
  };
  if (rate === null && !userInput) {
    issue("blocks", tab, row, "reward_rate", "Rate is blank, but the rule isn't marked user_input_required.", "Enter the rate, or set calculation_method to user_input_required.");
  }
  if (rule.rate_unit === "cashback_percent" && rate !== null && rate > 0.2) {
    issue("blocks", tab, row, "reward_rate", `Rate ${rate} would mean ${rate * 100}% cashback. Other rows store 1% as 0.01, so this is treated as unknown.`, `If you meant ${rate}%, write ${rate / 100}.`);
    rule.rate = null;
  }
  if (rule.end_date && rule.end_date < TODAY && rule.active) {
    issue("fix", tab, row, "end_date", `Ended on ${rule.end_date} but still marked active.`, "Set active to FALSE or update the end date.");
  }
  if (rule.start_date && rule.start_date > TODAY) {
    issue("info", tab, row, "start_date", `Starts on ${rule.start_date}, so it's ignored until then.`, "No action needed.");
  }
  if (EVERYDAY_TYPES.has(rule.type) && !userInput && rule.sources.length === 0) {
    issue("fix", tab, row, "rule_id", "No row in Sources points to this rule. The app will fall back to the card's general source.", "Add a Sources row with this rule_id, the issuer link and the last-checked date.");
  }
  if (!rulesByCard.has(r.card_id)) rulesByCard.set(r.card_id, []);
  rulesByCard.get(r.card_id).push(rule);
}

// Category IDs: the Sheet has no tab saying which shops or MCCs belong to each category.
const categoryInfo = new Map(R("Categories").map((c) => [c.category_id, c]));
const categories = [...categoryIdsUsed.entries()].map(([id, rules]) => {
  const info = categoryInfo.get(id);
  if (T.Categories.header.length && !info) issue("fix", "Categories", "(new row)", "category_id", `"${id}" is used in Rule_Conditions but isn't listed in Categories.`, "Add a row for it.");
  return {
    id,
    name: text(info?.display_name) ?? id,
    status: text(info?.status),
    source_url: info ? url(info.source_url, "Categories", info._row, "source_url") : null,
    last_checked: info ? date(info.last_checked, "Categories", info._row, "last_checked") : null,
    used_by_rules: [...rules].sort(),
  };
});
for (const c of R("Categories")) {
  if (!categoryIdsUsed.has(c.category_id)) issue("info", "Categories", c._row, "category_id", `"${c.category_id}" isn't used by any rule.`, "Fine to keep; delete it if it's not needed.");
}
if (categories.length && !["category_ids", "categories", "category_id", "category"].some((c) => T.Merchants.header.includes(c))) {
  issue(
    "blocks", "(new tab) Categories", "-", "-",
    `${categories.length} category IDs are used in Rule_Conditions (e.g. ${categories.slice(0, 4).map((c) => c.id).join(", ")}), but nothing says which shops belong to each one. Until then, category bonuses can't be matched to a shop and show as "may apply, unknown".`,
    "Add a category_ids column to Merchants listing each shop's category IDs (comma-separated), using exactly the IDs in Rule_Conditions. The full list is at the end of this report.",
  );
}

// ---------- benefits ----------
const benefitsByCard = new Map();
for (const b of R("Benefits")) {
  const tab = "Benefits", row = b._row;
  mustExist(cardIds, b.card_id, tab, row, "card_id", "card in the Cards tab");
  const benefit = {
    id: b.benefit_id,
    type: text(b.benefit_type),
    name: text(b.benefit_name),
    value: num(b.value, tab, row, "value"),
    unit: text(b.unit),
    notes: text(b.notes),
  };
  if (!benefitsByCard.has(b.card_id)) benefitsByCard.set(b.card_id, []);
  benefitsByCard.get(b.card_id).push(benefit);
}
issue(
  "fix", "Benefits", "all rows", "(new column) source_id",
  "Benefits have no link to a source, so each benefit can only show the card's general source page.",
  "Add a source_id column to Benefits, pointing to a row in Sources.",
);

// ---------- account products, relationships, eligibility ----------
const accounts = new Map(R("Account_Products").map((a) => [a.account_product_id, a]));
const accountsByCard = new Map();
for (const rel of R("Card_Relationships")) {
  const tab = "Card_Relationships", row = rel._row;
  mustExist(cardIds, rel.card_id, tab, row, "card_id", "card in the Cards tab");
  mustExist(accountIds, rel.account_product_id, tab, row, "account_product_id", "row in Account_Products");
  const a = accounts.get(rel.account_product_id);
  if (!a) continue;
  const atab = "Account_Products", arow = a._row;
  const entry = {
    id: a.account_product_id,
    provider: text(a.provider),
    name: text(a.product_name),
    type: text(a.product_type),
    monthly_fee: num(a.monthly_fee, atab, arow, "monthly_fee"),
    annual_fee: num(a.annual_fee, atab, arow, "annual_fee"),
    currency: text(a.currency),
    relationship: text(rel.relationship_type),
    required: bool(rel.required, tab, row, "required"),
    notes: text(a.notes),
  };
  if (!accountsByCard.has(rel.card_id)) accountsByCard.set(rel.card_id, []);
  accountsByCard.get(rel.card_id).push(entry);
}

const eligCondByRule = new Map();
for (const c of R("Eligibility_Conditions")) {
  if (!eligCondByRule.has(c.eligibility_rule_id)) eligCondByRule.set(c.eligibility_rule_id, []);
  eligCondByRule.get(c.eligibility_rule_id).push({
    type: text(c.condition_type), operator: text(c.operator), value_1: text(c.value_1),
    value_2: text(c.value_2), unit: text(c.unit), notes: text(c.notes),
  });
}
const eligByCard = new Map();
for (const e of R("Eligibility_Rules")) {
  mustExist(cardIds, e.card_id, "Eligibility_Rules", e._row, "card_id", "card in the Cards tab");
  if (!eligByCard.has(e.card_id)) eligByCard.set(e.card_id, []);
  eligByCard.get(e.card_id).push({
    id: e.eligibility_rule_id, name: text(e.rule_name), notes: text(e.notes),
    conditions: eligCondByRule.get(e.eligibility_rule_id) ?? [],
  });
}

// ---------- cards ----------
const CARD_IMAGE_DIR = path.join(ROOT, "apps", "web", "public", "cards");
function findCardImage(cardId) {
  for (const ext of ["webp", "png", "jpg", "jpeg"]) {
    if (fs.existsSync(path.join(CARD_IMAGE_DIR, `${cardId}.${ext}`))) return `${cardId}.${ext}`;
  }
  return null;
}
const KNOWN_NETWORKS = new Set(["Visa", "Mastercard", "American Express", "Visa/Mastercard"]);
if (!T.Cards.header.includes("card_type")) issue(
  "blocks", "Cards", "all rows", "(new column) card_type",
  "There's no column saying whether each card is credit, debit or charge. This matters for Section 75 purchase protection and for the debit vs credit rules.",
  "Add a card_type column with credit, debit or charge for every card.",
);

const cards = R("Cards").map((c) => {
  const tab = "Cards", row = c._row;
  const network = text(c.network);
  if (!network) issue("fix", tab, row, "network", `Network is blank for ${c.card_name}. The site shows "network unknown".`, "Enter Visa, Mastercard or American Express.");
  else if (!KNOWN_NETWORKS.has(network)) issue("fix", tab, row, "network", `Unexpected network "${network}".`, "Use Visa, Mastercard or American Express.");
  if (network === "Visa/Mastercard") issue("info", tab, row, "network", `"Visa/Mastercard": either network may be issued. Fine for Amex checks; MCC-based bonuses use both.`, "No action needed unless you know which one.");
  if (!programIds.has(c.reward_program_id) && !blank(c.reward_program_id)) mustExist(programIds, c.reward_program_id, tab, row, "reward_program_id", "programme in Reward_Programs");
  if (blank(c.reward_program_id)) issue("fix", tab, row, "reward_program_id", `Blank for ${c.card_name}. We can't tell if it earns nothing or the data is missing.`, 'If the card earns no rewards, write "none". Otherwise add the programme.');

  const fxBasis = text(c.fx_rate_basis);
  const fxMarkup = num(c.fx_markup_percent, tab, row, "fx_markup_percent", "percentPoints");
  const fxFixed = num(c.fx_fixed_fee, tab, row, "fx_fixed_fee");
  if (fxMarkup === null) issue("blocks", tab, row, "fx_markup_percent", `Foreign transaction fee is blank for ${c.card_name}, so foreign-currency purchases will show "unknown".`, "Enter the fee as a percent number (e.g. 2.99), or 0 if there's no fee.");
  if (!fxBasis || fxBasis === "unknown") issue("info", tab, row, "fx_rate_basis", `Exchange rate basis is ${fxBasis ? '"unknown"' : "blank"}.`, "Enter network_rate, issuer_rate or network_rate_plus_markup.");
  if (fxFixed === null) issue("info", tab, row, "fx_fixed_fee", "Fixed fee per foreign transaction is blank (treated as unknown).", "Enter 0 if there's no fixed fee.");

  const annualFee = num(c.annual_fee, tab, row, "annual_fee");
  if (annualFee === null) issue("fix", tab, row, "annual_fee", `Annual fee is blank for ${c.card_name}.`, "Enter the fee, or 0.");

  const terms = url(c.terms_url, tab, row, "terms_url");
  const rewardsUrl = url(c.rewards_url, tab, row, "rewards_url");
  const cardSources = sourcesByCard.get(c.card_id) ?? [];
  if (!terms && !rewardsUrl && cardSources.length === 0) issue("blocks", tab, row, "terms_url", `${c.card_name} has no source link at all.`, "Add the issuer's product page link.");
  else if (!terms) issue("info", tab, row, "terms_url", "Terms link is blank.", "Add the link to the card's terms and conditions.");

  const lastVerified = date(c.last_verified, tab, row, "last_verified");
  if (!lastVerified) issue("blocks", tab, row, "last_verified", "No last-checked date.", "Enter the date (YYYY-MM-DD).");

  const rules = rulesByCard.get(c.card_id) ?? [];
  const everyday = rules.filter((r) => EVERYDAY_TYPES.has(r.type));
  // An "everywhere else" rule (category condition with <>, e.g. "not Tesco") also covers ordinary purchases.
  const isEverywhereElse = (r) => {
    const cats = r.conditions.filter((c) => c.type === "category");
    return cats.length > 0 && cats.every((c) => c.operator === "<>" || c.operator === "not=");
  };
  const hasBase = everyday.some(
    (r) => (r.type === "base" || r.type === "tier" || isEverywhereElse(r)) && r.calculation_method !== "user_input_required",
  );
  if (!blank(c.reward_program_id) && !hasBase) {
    issue("blocks", "Reward_Rules", `new row for ${c.card_id}`, "rule_type", `${c.card_name} (${c.card_id}) has no "base" rule, so the site shows 0 rewards on ordinary purchases outside its bonus categories.`, 'If it does earn on ordinary purchases, add a base rule with the rate. If it earns nothing, add a base rule with reward_rate 0 to confirm.');
  }
  const unknownStacking = everyday.filter((r) => r.stacking === "unknown" && r.calculation_method !== "user_input_required");
  if (everyday.filter((r) => r.calculation_method !== "user_input_required").length > 1 && unknownStacking.length) {
    for (const r of unknownStacking) {
      const raw = R("Reward_Rules").find((x) => x.rule_id === r.id);
      issue("fix", "Reward_Rules", raw._row, "stacking_behavior", `"unknown" for ${r.id}, and this card has other earning rules, so we can't tell if they add together.`, "Set to stack_additive, highest_applicable or override.");
    }
  }

  return {
    id: c.card_id,
    name: text(c.card_name),
    issuer: text(c.issuer),
    network,
    card_type: (() => {
      if (!T.Cards.header.includes("card_type")) return null;
      const v = text(c.card_type)?.toLowerCase() ?? null;
      if (v && !["credit", "debit", "charge"].includes(v)) {
        issue("fix", tab, row, "card_type", `"${c.card_type}" should be credit, debit or charge.`, "Use credit, debit or charge.");
        return null;
      }
      if (!v) issue("fix", tab, row, "card_type", "Blank.", "Enter credit, debit or charge.");
      return v;
    })(),
    country: text(c.country),
    status: text(c.status),
    reward_program_id: text(c.reward_program_id),
    annual_fee: annualFee,
    annual_fee_currency: text(c.annual_fee_currency),
    fx: {
      rate_basis: fxBasis === "unknown" ? null : fxBasis,
      markup_percent: fxMarkup,
      fixed_fee: fxFixed,
      fixed_fee_currency: text(c.fx_fixed_fee_currency),
      weekend_markup_percent: num(c.fx_weekend_markup_percent, tab, row, "fx_weekend_markup_percent", "percentPoints"),
      atm_fee: text(c.fx_atm_fee),
      // good / medium / poor / unknown, from the formula in the Sheet's fx_score column.
      score: (() => {
        const v = text(c.fx_score)?.toLowerCase() ?? null;
        if (v && !["good", "medium", "poor", "unknown"].includes(v)) {
          issue("fix", tab, row, "fx_score", `"${c.fx_score}" should be good, medium, poor or unknown.`, "Check the formula in this cell.");
          return null;
        }
        return v === "unknown" ? null : v;
      })(),
    },
    notes: text(c.general_notes),
    terms_url: terms,
    rewards_url: rewardsUrl,
    // Optional column: a picture of the card (a web link, or a file name in apps/web/public/cards/).
    // A file named after the card in apps/web/public/cards/ (e.g. chase_uk_credit.png) is used automatically.
    image_url: (T.Cards.header.includes("image_url") ? text(c.image_url) : null) ?? findCardImage(c.card_id),
    last_verified: lastVerified,
    sources: cardSources,
    rules,
    caps: capsByCard.get(c.card_id) ?? [],
    benefits: benefitsByCard.get(c.card_id) ?? [],
    accounts: accountsByCard.get(c.card_id) ?? [],
    // Accounts the card's rewards depend on (Card_Relationships type "reward_eligibility_account"), shown as a label.
    reward_requirements: (accountsByCard.get(c.card_id) ?? []).filter((a) => a.relationship === "reward_eligibility_account").map((a) => a.name).filter(Boolean),
    eligibility: eligByCard.get(c.card_id) ?? [],
  };
});

// ---------- merchants ----------
if (!merchantColumns.has("accepts_amex")) issue(
  "info", "Merchants", "all rows", "(new column) accepts_amex",
  "No column says whether each shop accepts American Express. Amex acceptance isn't checked for now (founder decision); adding this column later switches the check on.",
  "Add an accepts_amex column with TRUE, FALSE or blank (unknown), ideally with a source.",
);
for (const col of ["amazon_supported_channels", "virgin_atlantic_direct"]) {
  if (merchantColumns.has(col) && R("Merchants").every((m) => blank(m[col]))) {
    const example = col === "amazon_supported_channels" ? "the Amazon Barclaycard 1% rate" : "the Virgin Atlantic card direct-purchase bonus";
    issue("blocks", "Merchants", "all rows", col, `The ${col} column is empty for every shop, but rules depend on it (${example}). That bonus can't be matched to any shop.`, "Put TRUE in this column for the shops it applies to.");
  }
}
const categoryColumn = ["category_ids", "categories", "category_id", "category"].find((c) => merchantColumns.has(c)) ?? null;
const merchants = R("Merchants").map((m) => {
  const tab = "Merchants", row = m._row;
  if (blank(m.merchant_name)) issue("blocks", tab, row, "merchant_name", "Shop name is blank.", "Enter the name.");
  const mcc = (v, col) => {
    if (blank(v) || /^n\/?a$/i.test(String(v).trim())) return null;
    const s = String(v).trim();
    if (!/^\d{3,4}$/.test(s)) {
      issue("fix", tab, row, col, `"${s}" isn't a 4-digit MCC code.`, "Enter the 4-digit code.");
      return null;
    }
    return s.padStart(4, "0");
  };
  if (blank(m.visa_primary_mcc) && blank(m.mastercard_primary_mcc)) issue("fix", tab, row, "visa_primary_mcc", "No MCC codes.", "Enter the typical MCC.");
  const extra = {};
  for (const col of T.Merchants.header) {
    if (col === categoryColumn || col === "accepts_amex" || col === "category_status") continue;
    if (!["merchant_id", "merchant_name", "merchant_group", "notes", "visa_primary_mcc", "visa_secondary_mcc", "visa_category", "mastercard_primary_mcc", "mastercard_secondary_mcc", "mastercard_category"].includes(col) && col) {
      extra[col] = bool(m[col], tab, row, col);
    }
  }
  return {
    _row: m._row,
    id: m.merchant_id,
    name: text(m.merchant_name),
    group: text(m.merchant_group),
    notes: text(m.notes),
    accepts_amex: merchantColumns.has("accepts_amex") ? bool(m.accepts_amex, tab, row, "accepts_amex") : null,
    category_status: merchantColumns.has("category_status") ? text(m.category_status)?.toLowerCase() ?? null : null,
    // Optional column: category IDs for this shop (comma-separated). If the column doesn't exist, categories are unknown.
    // Blank = not categorised yet (unknown). "none" = checked, in no category.
    categories: !categoryColumn || blank(m[categoryColumn])
      ? null
      : String(m[categoryColumn]).trim().toLowerCase() === "none"
        ? []
        : String(m[categoryColumn]).split(",").map((x) => x.trim()).filter(Boolean),
    mcc: {
      visa: { primary: mcc(m.visa_primary_mcc, "visa_primary_mcc"), secondary: mcc(m.visa_secondary_mcc, "visa_secondary_mcc"), category: text(m.visa_category) },
      mastercard: { primary: mcc(m.mastercard_primary_mcc, "mastercard_primary_mcc"), secondary: mcc(m.mastercard_secondary_mcc, "mastercard_secondary_mcc"), category: text(m.mastercard_category) },
    },
    flags: extra,
  };
});

if (categoryColumn) {
  const uncategorised = merchants.filter((m) => m.categories === null);
  if (uncategorised.length) {
    issue("blocks", "Merchants", uncategorised.length === merchants.length ? "all rows" : uncategorised.map((m) => m._row ?? m.id).join(", "), categoryColumn,
      `${uncategorised.length} of ${merchants.length} shops have a blank ${categoryColumn}, so category bonuses there show as "may apply".`,
      'List the shop\'s category IDs (comma-separated), or write "none" if it\'s in no category.');
  }
  const known = new Set(categories.map((c) => c.id));
  for (const m of merchants) {
    for (const id of m.categories ?? []) {
      if (!known.has(id)) issue("fix", "Merchants", m._row, categoryColumn, `"${id}" isn't used by any rule in Rule_Conditions (typo?).`, "Check the spelling against the category list.");
    }
  }
}

// ---------- write public files ----------
const meta = { generated_on: TODAY, source: "Founders' Google Sheet \"Cardmaxxer (Clean)\" (private master copy)", about: "Generated by scripts/import-sheet.mjs. Do not edit by hand. null means unknown." };
// Free-text research notes stay private: they are removed from the public files.
const stripNotes = (key, value) => (key === "notes" || key === "_row" ? undefined : value);
const write = (file, data) => fs.writeFileSync(path.join(OUT, file), JSON.stringify(data, stripNotes, 2) + "\n");
write("cards.json", { ...meta, cards });
write("merchants.json", { ...meta, merchants });
write("programs.json", {
  ...meta,
  programs,
  categories,
  memberships: R("Memberships").map((m) => ({ id: m.membership_id, name: text(m.membership_name), provider: text(m.provider), type: text(m.membership_type), notes: text(m.notes) })),
  events: R("Events").map((e) => ({ id: e.event_id, name: text(e.event_name), provider: text(e.provider), start_date: date(e.start_date, "Events", e._row, "start_date"), end_date: date(e.end_date, "Events", e._row, "end_date"), notes: text(e.notes) })),
});

// ---------- write private report ----------
/** Groups problems that share the same tab, column and fix, so the Sheet tab stays short. */
function groupIssues(list) {
  const groups = new Map();
  for (const i of list) {
    const key = [i.severity, i.tab, i.column, i.fix].join("|");
    if (!groups.has(key)) groups.set(key, { ...i, rows: [], problems: new Set() });
    const g = groups.get(key);
    g.rows.push(String(i.row));
    g.problems.add(i.problem);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    problem: g.problems.size === 1 ? g.problem : `${[...g.problems][0]} (Similar problem on each row listed.)`,
  }));
}
const order = { blocks: 0, fix: 1, info: 2 };
const label = { blocks: "Blocks correct recommendations", fix: "Should fix", info: "Worth knowing" };
issues.sort((a, b) => order[a.severity] - order[b.severity] || a.tab.localeCompare(b.tab) || String(a.row).localeCompare(String(b.row), undefined, { numeric: true }));
const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
let md = `# Data problems to fix in the Google Sheet\n\nGenerated ${TODAY} by scripts/import-sheet.mjs. Private: not uploaded to GitHub.\n\n`;
md += `Row numbers are the row numbers you see in Google Sheets.\n\n`;
md += `| | Count |\n| --- | --- |\n`;
for (const s of ["blocks", "fix", "info"]) md += `| ${label[s]} | ${issues.filter((i) => i.severity === s).length} |\n`;
for (const s of ["blocks", "fix", "info"]) {
  const list = issues.filter((i) => i.severity === s);
  if (!list.length) continue;
  md += `\n## ${label[s]} (${list.length})\n\n| Tab | Row | Column | What's wrong | How to fix |\n| --- | --- | --- | --- | --- |\n`;
  for (const i of list) md += `| ${esc(i.tab)} | ${esc(i.row)} | ${esc(i.column)} | ${esc(i.problem)} | ${esc(i.fix)} |\n`;
}
md += `\n## Category IDs that need defining\n\n| category_id | Used by rules |\n| --- | --- |\n`;
for (const c of categories) md += `| ${c.id} | ${c.used_by_rules.join(", ")} |\n`;
fs.writeFileSync(path.join(RAW, "import-report.md"), md);
// Same list as rows, for the "Import_Problems" tab in the Google Sheet (written by Claude during a session).
const sheetRows = [
  [`Generated ${TODAY} by Claude from this Sheet. Rewritten on every import, so don't edit this tab. Row numbers match the rows you see.`, "", "", "", "", ""],
  ["Severity", "Tab", "Row", "Column", "What's wrong", "How to fix"],
  ...groupIssues(issues).map((g) => [label[g.severity], g.tab, g.rows.join(", "), g.column, g.problem, g.fix]),
];
fs.writeFileSync(path.join(RAW, "import-report-rows.json"), JSON.stringify(sheetRows));

console.log(`cards: ${cards.length}, merchants: ${merchants.length}, programs: ${programs.length}, categories: ${categories.length}`);
for (const s of ["blocks", "fix", "info"]) console.log(`${label[s]}: ${issues.filter((i) => i.severity === s).length}`);
