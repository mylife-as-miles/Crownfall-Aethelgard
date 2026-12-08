#!/usr/bin/env node
// Exports the drafts as one JSON corpus for an in-game encyclopedia to load.
//   node docs/chronicles/encyclopedia-drafts/tools/export-corpus.mjs --out <file.json> [--plain]
// Each entry carries the fields of ChronicleEntry (shared/chronicles/types.ts) plus the
// encyclopedia's own. --plain also adds `text`, the body with Markdown and wiki-link syntax removed.
// The output is generated: do not commit it beside the articles.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import url from "node:url";
import { dirOf, linksOf, parseArticle, readManifest, wordCount } from "./check-drafts.mjs";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const OUT = args.includes("--out") ? args[args.indexOf("--out") + 1] : null;
const PLAIN = args.includes("--plain");
const LABELS = { Recorded: "recorded", Disputed: "disputed", Testimony: "testimony", Rumor: "rumor" };
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const display = (s) => s.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2");
function plain(markdown, titles) {
  return display(markdown).replace(/\[\[([^\]]+)\]\]/g, (_, id) => titles.get(id.trim()) || id)
    .replace(/^>\s?/gm, "").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/`([^`]+)`/g, "$1").trim();
}

const manifest = readManifest();
const titles = new Map(manifest.map((e) => [e.id, e.title]));
const entries = [], problems = [];
for (const e of manifest) {
  const file = path.join(ROOT, dirOf(e), `${e.id}.md`);
  if (!existsSync(file)) continue;
  const parsed = parseArticle(readFileSync(file, "utf8"));
  if (!parsed) { problems.push(`${e.id}: no front matter`); continue; }
  const { meta, body } = parsed;
  // Split the body into a lead and sections.
  const parts = body.trim().split(/^## +(.+)$/m);
  const lead = parts[0].trim();
  const sections = [];
  for (let i = 1; i < parts.length; i += 2) sections.push({ heading: parts[i].trim(), markdown: parts[i + 1].trim() });
  // Labelled claims: blockquotes that open with a bold reliability label.
  const claims = [];
  for (const m of body.matchAll(/^> \*\*(Recorded|Disputed|Testimony|Rumor)\.?\*\*\s*(?:\(([^)]+)\))?\.?\s*([\s\S]*?)(?=\n(?!>)|$)/gm)) {
    const text = m[3].replace(/\n>\s?/g, " ").trim();
    claims.push({ label: LABELS[m[1]], sourceId: m[2] && KEBAB.test(m[2].trim()) ? m[2].trim() : undefined, markdown: text });
  }
  const entry = {
    // ChronicleEntry
    id: meta.id, collection: meta.collection, canonStatus: meta.canonStatus, label: meta.label, title: meta.title, body: body.trim(),
    ...(meta.nation ? { nation: meta.nation } : {}),
    ...(meta.eventIds && meta.eventIds.length ? { eventId: meta.eventIds[0] } : {}),
    sourceIds: meta.sourceIds || [],
    // Encyclopedia fields
    scope: meta.scope, category: meta.category, subcategory: meta.subcategory, spoiler: meta.spoiler,
    eventIds: meta.eventIds || [], timeline: meta.timeline || [], related: meta.related || [], links: [...new Set(linksOf(body))],
    provenance: meta.provenance, summary: plain(lead.split(/\n\s*\n/)[0], titles), lead, sections, claims, words: wordCount(body),
    ...(PLAIN ? { text: plain(body, titles) } : {}),
  };
  // The registry's own proposal rules (validateChronicleProposal), restated so the export fails early.
  if (!KEBAB.test(entry.id)) problems.push(`${e.id}: id is not kebab-case`);
  if (!["working-proposal", "placeholder"].includes(entry.canonStatus)) problems.push(`${e.id}: status ${entry.canonStatus} is granted only by the creator`);
  if (!["atlas", "interregnum", "laws", "contested"].includes(entry.collection)) problems.push(`${e.id}: unknown collection`);
  if (!Object.values(LABELS).includes(entry.label)) problems.push(`${e.id}: unknown label`);
  if (!entry.sourceIds.every((s) => KEBAB.test(s))) problems.push(`${e.id}: source ids must be kebab-case`);
  entries.push(entry);
}
const corpus = { schema: 1, generatedBy: "tools/export-corpus.mjs", note: "Working proposals. Not approved; not for release builds.", count: entries.length, entries };
if (problems.length) { console.error(problems.join("\n")); process.exitCode = 1; }
if (OUT) { writeFileSync(OUT, JSON.stringify(corpus)); console.log(`${entries.length} entries, ${entries.reduce((n, x) => n + x.claims.length, 0)} labelled claims -> ${OUT}`); }
else console.log(`${entries.length} entries, ${entries.reduce((n, x) => n + x.claims.length, 0)} labelled claims (pass --out <file> to write)`);
