// Decides whether a website really belongs to a shop name.
// A short or very common word must appear in the website address.
// Two distinctive words may match the page title instead (American Airlines on aa.com).

const IGNORE = new Set([
  "the", "and", "for", "uk", "com", "by", "of", "at", "co", "a", "to", "on", "in",
  "shop", "store", "food", "group", "clubs", "airways", "premium", "plus", "direct", "workshop",
]);

const PARENTS = new Set(["amazon", "apple", "virgin", "shell", "tesco", "google", "sky", "uber"]);

export function compact(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
}

function wordsOf(name) {
  return String(name ?? "")
    .toLowerCase()
    .replace(/e\.on/g, "eon")
    .replace(/&/g, " and ")
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !IGNORE.has(word));
}

export function keywords(name) {
  const words = wordsOf(name);
  const long = words.filter((word) => word.length >= 4);
  const distinct = long.filter((word) => !PARENTS.has(word));
  if (distinct.length) return distinct;
  if (long.length) return long;
  return words.filter((word) => word.length >= 2);
}

export function hostOk(requested, finalHost) {
  const req = String(requested ?? "").toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  const fin = String(finalHost ?? "").toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  if (!req || !fin || req.includes("/") || fin.includes("/")) return false;
  if (fin === req) return true;
  if (fin.endsWith(`.${req}`)) return true;
  if (req.endsWith(`.${fin}`)) return true;
  return false;
}

function includesWord(hay, word) {
  if (hay.includes(word)) return true;
  return word.endsWith("s") && word.length > 4 && hay.includes(word.slice(0, -1));
}

export function brandMatches(name, domain, title, aliases = []) {
  const dom = compact(domain);
  const heading = compact(title);
  const combined = `${dom}${heading}`;
  if (aliases.some((alias) => {
    const token = compact(alias);
    return token.length >= 2 && combined.includes(token);
  })) return true;

  const need = keywords(name);
  if (need.length === 0) return false;
  if (need.every((word) => includesWord(dom, word))) return true;
  const titled = need.every((word) => includesWord(heading, word));
  if (!titled) return false;
  if (need.length >= 2 && need.every((word) => word.length >= 5)) return true;
  if (need.length === 1 && need[0].length >= 8) return true;
  return false;
}
