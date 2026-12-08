#!/usr/bin/env node
// Validates the encyclopedia drafts against the manifest and the repository's spoiler guard.
//   node docs/chronicles/encyclopedia-drafts/tools/check-drafts.mjs [--only <batch>] [--allow-missing] [--json <file>]
// The guard phrases are never stored here: their hashes are read from shared/chronicles/content.test.ts.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import url from "node:url";

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const REPO = path.resolve(ROOT, "../../..");
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const ONLY = opt("--only"), JSON_OUT = opt("--json"), ALLOW_MISSING = args.includes("--allow-missing");

const SCOPES = ["aethelgard", "korvenia", "solforiz", "kwind-09", "cross-kingdom"];
const NATIONS = ["aethelgard", "korvenia", "solforiz", "kwind-09"];
const COLLECTIONS = ["atlas", "interregnum", "laws", "contested"];
const LABELS = ["recorded", "disputed", "testimony", "rumor"];
const SPOILERS = ["public", "adjacent"];
const UNAPPROVED = ["working-proposal", "placeholder"];
const APPROVED_IDS = ["korvenia", "solforiz", "aethelgard", "kwind-09", "year-0", "years-1-12", "year-19", "year-33", "why-representatives", "the-muster", "law-of-the-pawn"];
const ANCHORS = ["year-0", "years-1-12", "year-19", "year-33"];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function dirOf(entry) { return entry.id.startsWith("src-") ? "sources" : entry.scope === "cross-kingdom" ? "shared" : entry.scope; }

export function readManifest() {
  const lines = readFileSync(path.join(ROOT, "_meta/manifest.psv"), "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
  return lines.map((line) => {
    const [id, title, scope, category, subcategory, collection, label, spoiler, from, to, batch, ...brief] = line.split("|");
    return { id, title, scope, category, subcategory, collection, label, spoiler, from: from === "" ? null : +from, to: to === "" ? null : +to, batch, brief: brief.join("|") };
  });
}

// --- spoiler guard (hashes from the repository's own test) ---
const guardSource = readFileSync(path.join(REPO, "shared/chronicles/content.test.ts"), "utf8");
const GUARD = [...guardSource.matchAll(/\{\s*length:\s*(\d+),\s*sha256:\s*"([0-9a-f]{64})"\s*\}/g)].map((m) => ({ length: +m[1], sha256: m[2] }));
if (GUARD.length === 0) throw new Error("No guard hashes found in shared/chronicles/content.test.ts");
const normalize = (text) => text.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const sha = (text) => createHash("sha256").update(text).digest("hex");
const guardCache = new Map();
/** Returns the positions (as short context strings) of guarded phrases in the text. */
export function guardHits(text) {
  const n = normalize(text), hits = [];
  for (const length of new Set(GUARD.map((g) => g.length))) {
    const wanted = new Set(GUARD.filter((g) => g.length === length).map((g) => g.sha256));
    for (let i = 0; i + length <= n.length; i++) {
      const slice = n.slice(i, i + length);
      let hit = guardCache.get(slice);
      if (hit === undefined) { hit = wanted.has(sha(slice)); guardCache.set(slice, hit); }
      if (hit) hits.push(`…${n.slice(Math.max(0, i - 24), i)}[${"#".repeat(length)}]${n.slice(i + length, i + length + 24)}…`);
    }
  }
  return hits;
}

// --- front matter ---
export function parseArticle(text) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) return null;
  const meta = {}; let block = null;
  for (const raw of m[1].split("\n")) {
    if (!raw.trim()) continue;
    const nested = /^ {2}([A-Za-z]+):\s*(.*)$/.exec(raw);
    if (nested && block) { meta[block][nested[1]] = unquote(nested[2]); continue; }
    const top = /^([A-Za-z]+):\s*(.*)$/.exec(raw);
    if (!top) { meta.__bad = (meta.__bad || []).concat(raw); continue; }
    const [, key, value] = top;
    if (value === "") { meta[key] = {}; block = key; continue; }
    block = null;
    if (key === "timeline") { try { meta[key] = JSON.parse(value); } catch { meta.__bad = (meta.__bad || []).concat(raw); } continue; }
    if (value.startsWith("[")) { meta[key] = value.replace(/^\[|\]$/g, "").split(",").map((s) => unquote(s.trim())).filter(Boolean); continue; }
    meta[key] = unquote(value);
  }
  return { meta, body: m[2] };
}
function unquote(value) { const v = value.trim(); return /^".*"$/.test(v) ? v.slice(1, -1).replace(/\\"/g, '"') : v; }
export const wordCount = (body) => (body.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
export const linksOf = (body) => [...body.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)].map((m) => m[1].trim());

function approvedBodies() {
  const content = readFileSync(path.join(REPO, "shared/chronicles/content.ts"), "utf8");
  const source = content.slice(content.indexOf("export const CHRONICLE_RECORDS:"));
  const out = {};
  for (const m of source.matchAll(/id:\s*"([a-z0-9-]+)",[\s\S]*?body:\s*"((?:[^"\\]|\\.)*)"/g)) out[m[1]] = JSON.parse(`"${m[2]}"`);
  return out;
}

function main() {
  const manifest = readManifest();
  const ids = new Set(manifest.map((e) => e.id));
  const problems = [], stats = { articles: 0, words: 0, byScope: {}, missing: 0 };
  const fail = (id, message) => problems.push(`${id}: ${message}`);
  if (ids.size !== manifest.length) fail("manifest", "duplicate ids");
  for (const e of manifest) {
    if (!KEBAB.test(e.id)) fail(e.id, "id is not kebab-case");
    if (APPROVED_IDS.includes(e.id)) fail(e.id, "id shadows an approved record");
    if (!SCOPES.includes(e.scope)) fail(e.id, `unknown scope ${e.scope}`);
    if (!COLLECTIONS.includes(e.collection)) fail(e.id, `unknown collection ${e.collection}`);
    if (!LABELS.includes(e.label)) fail(e.id, `unknown label ${e.label}`);
    if (!SPOILERS.includes(e.spoiler)) fail(e.id, `unknown spoiler class ${e.spoiler}`);
  }
  const approved = approvedBodies();
  const index = [];
  for (const e of manifest) {
    if (ONLY && e.batch !== ONLY) continue;
    const file = path.join(ROOT, dirOf(e), `${e.id}.md`);
    if (!existsSync(file)) { stats.missing++; if (!ALLOW_MISSING) fail(e.id, "article file is missing"); continue; }
    const parsed = parseArticle(readFileSync(file, "utf8"));
    if (!parsed) { fail(e.id, "no front matter"); continue; }
    const { meta, body } = parsed;
    if (meta.__bad) fail(e.id, `unparsed front-matter lines: ${meta.__bad.join(" / ")}`);
    if (meta.id !== e.id) fail(e.id, `front-matter id is ${meta.id}`);
    if (meta.title !== e.title) fail(e.id, `title differs from the manifest: ${JSON.stringify(meta.title)}`);
    if (meta.scope !== e.scope) fail(e.id, `scope is ${meta.scope}`);
    if (e.scope === "cross-kingdom" ? meta.nation !== undefined : meta.nation !== e.scope) fail(e.id, `nation is ${meta.nation}`);
    if (meta.nation !== undefined && !NATIONS.includes(meta.nation)) fail(e.id, "unknown nation");
    for (const key of ["collection", "category", "subcategory", "label", "spoiler"]) if (meta[key] !== e[key]) fail(e.id, `${key} is ${meta[key]}, manifest says ${e[key]}`);
    if (!UNAPPROVED.includes(meta.canonStatus)) fail(e.id, `canonStatus ${JSON.stringify(meta.canonStatus)} is not one an agent may write`);
    if (!Array.isArray(meta.timeline)) fail(e.id, "timeline is not a JSON list");
    else for (const span of meta.timeline) if (typeof span.from !== "number" || (span.to !== undefined && typeof span.to !== "number")) fail(e.id, "timeline span needs numeric from/to");
    for (const anchor of meta.eventIds || []) if (!ANCHORS.includes(anchor)) fail(e.id, `unknown eventId ${anchor}`);
    const related = meta.related || [];
    if (related.length < 3) fail(e.id, "fewer than three related articles");
    for (const r of related) { if (!ids.has(r)) fail(e.id, `related id ${r} does not exist`); if (r === e.id) fail(e.id, "relates to itself"); }
    for (const s of meta.sourceIds || []) if (!ids.has(s) || !s.startsWith("src-")) fail(e.id, `sourceId ${s} is not a source article`);
    for (const key of ["established", "unapproved", "new"]) if (!meta.provenance || !meta.provenance[key]) fail(e.id, `provenance.${key} is missing`);
    for (const link of linksOf(body)) if (!ids.has(link)) fail(e.id, `link [[${link}]] does not resolve`);
    const words = wordCount(body), floor = e.id.startsWith("src-") ? 250 : 450;
    if (words < floor) fail(e.id, `only ${words} words`);
    if (!/^## /m.test(body)) fail(e.id, "no sections");
    if (e.category === "overview") { const nation = approved[e.scope]; if (!nation || !body.includes(nation)) fail(e.id, "overview does not quote its approved record verbatim"); }
    stats.articles++; stats.words += words;
    const scope = stats.byScope[dirOf(e)] ||= { articles: 0, words: 0 };
    scope.articles++; scope.words += words;
    index.push({ ...e, brief: undefined, words, related, sourceIds: meta.sourceIds || [], links: [...new Set(linksOf(body))], timeline: meta.timeline, eventIds: meta.eventIds || [], file: path.relative(ROOT, file) });
  }
  // The guard covers every Markdown, JSON and script file under the drafts tree.
  const walk = (dir) => readdirSync(dir).flatMap((name) => { const p = path.join(dir, name); return statSync(p).isDirectory() ? walk(p) : [p]; });
  for (const file of walk(ROOT)) {
    if (!/\.(md|psv|json|mjs)$/.test(file)) continue;
    const hits = guardHits(readFileSync(file, "utf8"));
    if (hits.length) fail(path.relative(ROOT, file), `guarded phrase (${hits.length}): ${hits.slice(0, 3).join("  ")}`);
  }
  if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ stats, index }, null, 1));
  console.log(`${stats.articles} articles, ${stats.words} words${stats.missing ? `, ${stats.missing} not written yet` : ""}`);
  for (const [scope, s] of Object.entries(stats.byScope)) console.log(`  ${scope}: ${s.articles} articles, ${s.words} words`);
  if (problems.length) { console.log(`\n${problems.length} problems:`); for (const p of problems) console.log(`  ${p}`); process.exitCode = 1; }
  else console.log("No problems.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) main();
