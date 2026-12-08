// Builds the Chronicles encyclopedia from the Markdown source corpus in
// docs/chronicles/encyclopedia-drafts into the data both platforms read
// (shared/chronicles/encyclopedia/generated/). Validates as it goes and fails on
// any problem.
//
//   tsx scripts/build-chronicles-encyclopedia.ts           write the generated modules
//   tsx scripts/build-chronicles-encyclopedia.ts --check   fail if they are out of date
//
// Rules (docs/chronicles/ENCYCLOPEDIA.md):
// - Every source article must be an agent-written status (working proposal or placeholder);
//   the registry's own proposal validator decides. Approved records are never copied here:
//   the runtime takes them from the registry itself.
// - Articles classed `spoiler: adjacent` (the public record of Year 12) are kept out of every
//   module the encyclopedia loads by default: no id, title, link, related entry or backlink to
//   them is in the catalogue, the link table or the shelf chunks, and links to them there are
//   plain text. They are written to two modules of their own (restricted.ts and
//   chunk-restricted.ts), loaded only once the reader has watched the Prologue, whose own words
//   they record. The catalogue gates them on that (catalogue.ts, EncyclopediaAccess).
// - Every link, related id and source id must resolve; the spoiler-guard phrases from
//   shared/chronicles/content.test.ts must not occur in anything generated.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHRONICLE_REGISTRY, validateChronicleProposal } from '../shared/chronicles/registry.ts';
import { isEncyclopediaReplay } from '../shared/chronicles/encyclopedia/replays.ts';
import type { ChronicleEntry, ChronicleLabel } from '../shared/chronicles/types.ts';
import type {
  EncyclopediaArticle, EncyclopediaBlock, EncyclopediaChunk, EncyclopediaInline, EncyclopediaSection, EncyclopediaShelf, EncyclopediaSummary,
} from '../shared/chronicles/encyclopedia/types.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DRAFTS = join(ROOT, 'docs/chronicles/encyclopedia-drafts');
const OUT = join(ROOT, 'shared/chronicles/encyclopedia/generated');
const CHECK = process.argv.includes('--check');

// The drafts' own reader: manifest, front matter and file layout. Imported by file URL: on Windows a bare
// absolute path (C:\...) is read as a URL scheme and refused.
const drafts = await import(pathToFileURL(join(DRAFTS, 'tools/check-drafts.mjs')).href) as {
  readManifest(): { id: string; title: string; scope: string; category: string; subcategory: string; collection: string; label: string; spoiler: string }[];
  parseArticle(text: string): { meta: Record<string, unknown>; body: string } | null;
  dirOf(entry: { id: string; scope: string }): string;
};

const LABELS: Record<string, ChronicleLabel> = { Recorded: 'recorded', Disputed: 'disputed', Testimony: 'testimony', Rumor: 'rumor' };
const ANCHORS = new Set(['year-0', 'years-1-12', 'year-19', 'year-33']);
const SHELVES: readonly EncyclopediaShelf[] = ['aethelgard', 'korvenia', 'solforiz', 'kwind-09', 'shared', 'sources'];
const problems: string[] = [];
const fail = (where: string, message: string) => problems.push(`${where}: ${message}`);

// ---------------------------------------------------------------- source articles
const manifest = drafts.readManifest();
const approvedIds = new Set(CHRONICLE_REGISTRY.all.map((entry) => entry.id));
interface Source { id: string; title: string; meta: Record<string, any>; body: string; shelf: EncyclopediaShelf }
const sources: Source[] = [];
for (const entry of manifest) {
  const file = join(DRAFTS, drafts.dirOf(entry), `${entry.id}.md`);
  if (!existsSync(file)) { fail(entry.id, 'source article is missing'); continue; }
  const parsed = drafts.parseArticle(readFileSync(file, 'utf8'));
  if (!parsed) { fail(entry.id, 'no front matter'); continue; }
  const meta = parsed.meta as Record<string, any>;
  if (approvedIds.has(entry.id)) fail(entry.id, 'id shadows an approved record');
  // The registry decides what a proposal may be, exactly as it would for its own proposal list.
  const asEntry = { id: meta.id, collection: meta.collection, canonStatus: meta.canonStatus, label: meta.label, title: meta.title, body: parsed.body, nation: meta.nation, sourceIds: meta.sourceIds } as ChronicleEntry;
  for (const problem of validateChronicleProposal(asEntry)) fail(entry.id, problem);
  for (const key of ['category', 'subcategory', 'collection', 'label', 'spoiler'] as const) if (meta[key] !== entry[key]) fail(entry.id, `${key} differs from the manifest`);
  const shelf: EncyclopediaShelf = entry.id.startsWith('src-') ? 'sources' : meta.scope === 'cross-kingdom' ? 'shared' : meta.scope;
  if (!SHELVES.includes(shelf)) fail(entry.id, `unknown shelf ${shelf}`);
  sources.push({ id: entry.id, title: meta.title, meta, body: parsed.body, shelf });
}
const titles = new Map(sources.map((s) => [s.id, s.title]));
const shipped = new Set(sources.filter((s) => s.meta.spoiler === 'public').map((s) => s.id));
const withheld = sources.filter((s) => s.meta.spoiler !== 'public');
const restrictedIds = new Set(withheld.map((s) => s.id));
/** The articles links may point at while converting: public ones, and the restricted ones only inside the restricted modules. */
let linkable: ReadonlySet<string> = shipped;
let counting = true;
for (const s of withheld) if (s.meta.spoiler !== 'adjacent') fail(s.id, `unknown spoiler class ${s.meta.spoiler}`);

// ---------------------------------------------------------------- Markdown to blocks
let unlinked = 0;
function inline(text: string, where: string): EncyclopediaInline[] {
  const out: EncyclopediaInline[] = [];
  const push = (value: EncyclopediaInline) => {
    if (typeof value === 'string' && typeof out[out.length - 1] === 'string') out[out.length - 1] = (out[out.length - 1] as string) + value;
    else if (value !== '') out.push(value);
  };
  const link = (raw: string) => {
    const bar = raw.indexOf('|');
    const id = (bar < 0 ? raw : raw.slice(0, bar)).trim();
    const shown = bar < 0 ? titles.get(id) ?? id : raw.slice(bar + 1);
    if (!titles.has(id)) { fail(where, `link to unknown article ${id}`); return shown; }
    if (!linkable.has(id)) { if (counting) unlinked++; return shown; }
    return { k: 'link', id, c: shown } as const;
  };
  // Emphasis that wraps a link keeps the link and drops the emphasis.
  const emphasis = (kind: 'em' | 'strong', inner: string) => {
    if (!inner.includes('[[')) { push({ k: kind, c: inner }); return; }
    for (const piece of inline(inner, where)) push(piece);
  };
  let i = 0, plain = '';
  const flush = () => { if (plain) { push(plain); plain = ''; } };
  while (i < text.length) {
    if (text.startsWith('[[', i)) {
      const end = text.indexOf(']]', i);
      if (end < 0) { fail(where, 'unclosed link'); break; }
      flush(); push(link(text.slice(i + 2, end))); i = end + 2; continue;
    }
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2);
      if (end < 0) { fail(where, 'unclosed bold'); break; }
      flush(); emphasis('strong', text.slice(i + 2, end)); i = end + 2; continue;
    }
    if (text[i] === '*' && text[i + 1] !== ' ') {
      const end = text.indexOf('*', i + 1);
      if (end < 0) { fail(where, 'unclosed emphasis'); break; }
      flush(); emphasis('em', text.slice(i + 1, end)); i = end + 1; continue;
    }
    plain += text[i]; i++;
  }
  flush();
  for (const piece of out) {
    const c = typeof piece === 'string' ? piece : piece.c;
    if (/\[\[|\]\]|\*\*/u.test(c)) fail(where, `unparsed markup: ${c.slice(0, 60)}`);
  }
  return out;
}
const plainOf = (pieces: readonly EncyclopediaInline[]) => pieces.map((piece) => (typeof piece === 'string' ? piece : piece.c)).join('');
// Splits a table row on its pipes, leaving the pipe inside a [[id|text]] link alone.
function cells(row: string): string[] {
  const inner = row.trim().replace(/^\|/u, '').replace(/\|$/u, '');
  const out: string[] = [];
  let depth = 0, cell = '';
  for (let i = 0; i < inner.length; i++) {
    if (inner.startsWith('[[', i)) { depth++; cell += '[['; i++; continue; }
    if (inner.startsWith(']]', i) && depth > 0) { depth--; cell += ']]'; i++; continue; }
    if (inner[i] === '|' && depth === 0) { out.push(cell.trim()); cell = ''; continue; }
    cell += inner[i];
  }
  out.push(cell.trim());
  return out;
}

function blocks(markdown: string, where: string): EncyclopediaBlock[] {
  const out: EncyclopediaBlock[] = [];
  const paragraphs = markdown.split(/\n\s*\n/u).map((p) => p.trim()).filter(Boolean);
  for (const para of paragraphs) {
    const lines = para.split('\n');
    if (lines.every((line) => line.startsWith('>'))) {
      const text = lines.map((line) => line.replace(/^>\s?/u, '')).join(' ').trim();
      const m = /^\*\*(Recorded|Disputed|Testimony|Rumor)\.?\*\*\s*(?:\(([^)]+)\))?\.?\s*/u.exec(text);
      if (m) {
        const source = m[2]?.trim();
        if (source && !/^[a-z0-9]+(-[a-z0-9]+)*$/u.test(source)) fail(where, `claim source is not an id: ${source}`);
        else if (source && !titles.has(source)) fail(where, `claim source ${source} does not exist`);
        out.push({ t: 'claim', label: LABELS[m[1]], ...(source && linkable.has(source) ? { source } : {}), c: inline(text.slice(m[0].length), where) });
      } else out.push({ t: 'quote', c: inline(text, where) });
      continue;
    }
    if (lines.every((line) => line.trim().startsWith('|'))) {
      const rows = lines.filter((line) => !/^\|?\s*:?-{3,}/u.test(line.trim().replace(/^\|\s*/u, '|').slice(1)) && !/^\|(\s*:?-+:?\s*\|)+\s*$/u.test(line.trim()));
      const [head, ...body] = rows.map(cells);
      if (!head || body.length === 0) { fail(where, 'table without rows'); continue; }
      out.push({ t: 'table', head: head.map((cell) => inline(cell, where)), rows: body.map((row) => row.map((cell) => inline(cell, where))) });
      continue;
    }
    if (lines.every((line) => /^(- |\d+\. )/u.test(line))) {
      out.push({ t: 'list', ordered: /^\d/u.test(lines[0]), items: lines.map((line) => inline(line.replace(/^(- |\d+\. )/u, ''), where)) });
      continue;
    }
    if (lines.some((line) => /^(- |\d+\. |>|\|)/u.test(line))) {
      // A list or quote run straight on from a sentence: split it into its parts.
      let buffer: string[] = [];
      const flush = () => { if (buffer.length) out.push(...blocks(buffer.join('\n'), where)); buffer = []; };
      let kind = '';
      for (const line of lines) {
        const next = /^(- |\d+\. )/u.test(line) ? 'list' : line.startsWith('>') ? 'quote' : line.startsWith('|') ? 'table' : 'p';
        if (next !== kind) { flush(); kind = next; }
        buffer.push(line);
      }
      flush();
      continue;
    }
    out.push({ t: 'p', c: inline(lines.join(' '), where) });
  }
  return out;
}

const slug = (heading: string) => heading.normalize('NFKD').replace(/[̀-ͯ]/gu, '').toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '') || 'section';
const words = (text: string) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;

function convert(source: Source, restricted = false): EncyclopediaArticle {
  const parts = source.body.trim().split(/^## +(.+)$/mu);
  const lead = blocks(parts[0], source.id);
  const sections: EncyclopediaSection[] = [];
  const used = new Set<string>();
  for (let i = 1; i < parts.length; i += 2) {
    const heading = parts[i].trim();
    let id = slug(heading);
    for (let n = 2; used.has(id); n++) id = `${slug(heading)}-${n}`;
    used.add(id);
    sections.push({ id, heading, blocks: blocks(parts[i + 1] ?? '', `${source.id}#${id}`) });
  }
  const meta = source.meta;
  const firstParagraph = lead.find((block) => block.t === 'p') ?? sections[0]?.blocks.find((block) => block.t === 'p');
  const summary = firstParagraph && 'c' in firstParagraph ? plainOf(firstParagraph.c) : '';
  if (!summary) fail(source.id, 'no summary paragraph');
  if (!sections.length) fail(source.id, 'no sections');
  const keep = (ids: unknown) => (Array.isArray(ids) ? ids.filter((id: string) => {
    if (!titles.has(id)) fail(source.id, `reference to unknown article ${id}`);
    return linkable.has(id);
  }) : []);
  const timeline = Array.isArray(meta.timeline) ? meta.timeline : [];
  for (const span of timeline) {
    if (typeof span.from !== 'number' || (span.to !== undefined && typeof span.to !== 'number')) fail(source.id, 'timeline span needs numeric years');
    else if (span.to !== undefined && span.to < span.from) fail(source.id, `timeline span ends before it begins (${span.from}..${span.to})`);
    else if (span.from > 33 || (span.to ?? span.from) > 33) fail(source.id, 'timeline runs past Year 33');
  }
  const eventIds = Array.isArray(meta.eventIds) ? meta.eventIds : [];
  for (const anchor of eventIds) if (!ANCHORS.has(anchor)) fail(source.id, `unknown chronology anchor ${anchor}`);
  // A game the article plays on the board (shared/chronicles/encyclopedia/replays.ts).
  if (meta.replay !== undefined && !isEncyclopediaReplay(meta.replay)) fail(source.id, `unknown replay ${meta.replay}`);
  const text = [summary, ...sections.map((s) => s.heading)].join(' ') + ' ' + JSON.stringify([lead, sections]);
  return {
    id: source.id, title: source.title, scope: meta.scope, shelf: source.shelf,
    ...(meta.nation ? { nation: meta.nation } : {}),
    collection: meta.collection, category: meta.category, subcategory: meta.subcategory,
    canonStatus: meta.canonStatus, label: meta.label, spoiler: restricted ? 'adjacent' : 'public',
    eventIds, timeline: timeline.map((s: any) => ({ from: s.from, ...(s.to !== undefined ? { to: s.to } : {}), ...(s.note ? { note: s.note } : {}) })),
    related: keep(meta.related), sourceIds: keep(meta.sourceIds), summary,
    ...(isEncyclopediaReplay(meta.replay) ? { replay: meta.replay } : {}),
    headings: sections.map((s) => s.heading), words: words(text.replace(/"[a-z]+":/gu, ' ')), chunk: restricted ? 'restricted' : source.shelf,
    lead, sections,
  };
}

const articles = sources.filter((s) => shipped.has(s.id)).map((s) => convert(s));
// The restricted articles may link to each other and to every public article.
linkable = new Set([...shipped, ...restrictedIds]);
counting = false;
const restricted = withheld.map((s) => convert(s, true));
// Word counts use the plain text, not the JSON scaffolding.
const plainArticle = (a: EncyclopediaArticle) => [a.lead, ...a.sections.map((s) => s.blocks)].flat().map((block) =>
  block.t === 'list' ? block.items.map(plainOf).join(' ') : block.t === 'table' ? [...block.head, ...block.rows.flat()].map(plainOf).join(' ') : plainOf(block.c)).join(' ');
for (const a of [...articles, ...restricted]) (a as { words: number }).words = words(plainArticle(a)) + words(a.sections.map((s) => s.heading).join(' '));

// ---------------------------------------------------------------- reachability
const linksOut = new Map<string, Set<string>>();
const walk = (pieces: readonly EncyclopediaInline[], into: Set<string>) => { for (const p of pieces) if (typeof p !== 'string' && p.k === 'link') into.add(p.id); };
for (const a of [...articles, ...restricted]) {
  const out = new Set<string>(a.related);
  for (const block of [...a.lead, ...a.sections.flatMap((s) => s.blocks)]) {
    if (block.t === 'list') block.items.forEach((item) => walk(item, out));
    else if (block.t === 'table') [...block.head, ...block.rows.flat()].forEach((cell) => walk(cell, out));
    else walk(block.c, out);
  }
  a.sourceIds.forEach((id) => out.add(id));
  out.delete(a.id);
  linksOut.set(a.id, out);
}
const inbound = new Map(articles.map((a) => [a.id, 0]));
for (const a of articles) for (const id of linksOut.get(a.id)!) inbound.set(id, (inbound.get(id) ?? 0) + 1);
for (const [id, count] of inbound) if (count === 0) fail(id, 'orphaned: no shipped article links to it');
const categories = new Map<string, number>();
for (const a of articles) categories.set(`${a.shelf}/${a.category}`, (categories.get(`${a.shelf}/${a.category}`) ?? 0) + 1);
for (const shelf of SHELVES) if (!articles.some((a) => a.shelf === shelf)) fail(shelf, 'shelf has no articles');

// Which public articles mention each restricted one (in their text, related reading or sources),
// so that once the restricted articles are unlocked their "Mentioned in" is complete. The public
// modules keep those mentions as plain text; this table lives in the restricted module only.
const mentions: Record<string, string[]> = Object.fromEntries([...restrictedIds].map((id) => [id, [] as string[]]));
for (const s of sources.filter((item) => shipped.has(item.id))) {
  const named = new Set<string>([...s.body.matchAll(/\[\[([a-z0-9-]+)(?:\|[^\]]*)?\]\]/gu)].map((m) => m[1]));
  for (const key of ['related', 'sourceIds'] as const) if (Array.isArray(s.meta[key])) for (const id of s.meta[key]) named.add(id);
  for (const id of named) if (restrictedIds.has(id)) mentions[id].push(s.id);
}
for (const a of restricted) if (!mentions[a.id].length && ![...linksOut.entries()].some(([from, to]) => from !== a.id && restrictedIds.has(from) && to.has(a.id))) fail(a.id, 'orphaned: no article mentions it');

// ---------------------------------------------------------------- output
const summaryOf = ({ lead: _lead, sections: _sections, ...rest }: EncyclopediaArticle): EncyclopediaSummary => rest;
const literal = (value: unknown) => JSON.stringify(JSON.stringify(value));
const banner = '// Generated by scripts/build-chronicles-encyclopedia.ts from docs/chronicles/encyclopedia-drafts. Do not edit.\n';
const files = new Map<string, string>();
files.set('catalogue.ts', `${banner}import type { EncyclopediaSummary } from "../types";

/** Every bundled source article, without its text. All are agent-written proposals. */
export const ENCYCLOPEDIA_SUMMARIES: readonly EncyclopediaSummary[] = Object.freeze(JSON.parse(${literal(articles.map(summaryOf))}));

/** What the build left out, by count only: withheld articles are never named in the bundle. */
export const ENCYCLOPEDIA_BUILD = Object.freeze({ articles: ${articles.length}, words: ${articles.reduce((n, a) => n + a.words, 0)}, withheld: ${withheld.length}, unlinkedMentions: ${unlinked} });
`);
const linkTable = Object.fromEntries(articles.map((a) => [a.id, [...linksOut.get(a.id)!].filter((id) => !a.related.includes(id) && !a.sourceIds.includes(id))]));
files.set('links.ts', `${banner}/** Each bundled article's body links, so backlinks are known before any text loads. */
export const ENCYCLOPEDIA_LINKS: Readonly<Record<string, readonly string[]>> = Object.freeze(JSON.parse(${literal(linkTable)}));
`);
files.set('restricted.ts', `${banner}import type { EncyclopediaSummary } from "../types";

/**
 * The articles that give the public record of Year 12. Loaded only once the reader has watched the
 * Prologue (catalogue.ts, EncyclopediaAccess); never imported by any module loaded before then.
 */
export const ENCYCLOPEDIA_RESTRICTED: {
  readonly summaries: readonly EncyclopediaSummary[];
  readonly links: Readonly<Record<string, readonly string[]>>;
  readonly mentions: Readonly<Record<string, readonly string[]>>;
} = Object.freeze(JSON.parse(${literal({
  summaries: restricted.map(summaryOf),
  links: Object.fromEntries(restricted.map((a) => [a.id, [...linksOut.get(a.id)!].filter((id) => !a.related.includes(id) && !a.sourceIds.includes(id))])),
  mentions,
})}));
`);
files.set('chunk-restricted.ts', `${banner}import type { EncyclopediaChunk } from "../types";

export const ENCYCLOPEDIA_CHUNK: EncyclopediaChunk = JSON.parse(${literal({ chunk: 'restricted', articles: restricted.map(({ id, lead, sections }) => ({ id, lead, sections })) })});
`);
for (const shelf of SHELVES) {
  const chunk: EncyclopediaChunk = { chunk: shelf, articles: articles.filter((a) => a.shelf === shelf).map(({ id, lead, sections }) => ({ id, lead, sections })) };
  files.set(`chunk-${shelf}.ts`, `${banner}import type { EncyclopediaChunk } from "../types";

export const ENCYCLOPEDIA_CHUNK: EncyclopediaChunk = JSON.parse(${literal(chunk)});
`);
}

// The spoiler guard: the same hashed phrases content.test.ts holds, over everything generated.
const guardSource = readFileSync(join(ROOT, 'shared/chronicles/content.test.ts'), 'utf8');
const guard = [...guardSource.matchAll(/\{\s*length:\s*(\d+),\s*sha256:\s*"([0-9a-f]{64})"\s*\}/gu)].map((m) => ({ length: +m[1], sha256: m[2] }));
if (guard.length === 0) fail('guard', 'no spoiler-guard hashes found');
const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/gu, ' ').trim();
for (const [name, source] of files) {
  // Decode the JSON literals so the guard reads the words, not their escapes.
  const decoded = source.replace(/JSON\.parse\(("(?:[^"\\]|\\.)*")\)/gu, (_, lit: string) => JSON.parse(lit));
  const text = normalize(decoded);
  const seen = new Set<string>();
  for (const phrase of guard) {
    for (let i = 0; i + phrase.length <= text.length; i++) {
      const slice = text.slice(i, i + phrase.length);
      const key = `${phrase.length}:${slice}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (createHash('sha256').update(slice).digest('hex') === phrase.sha256) { fail(name, 'contains a spoiler-guard phrase'); break; }
    }
  }
}

if (problems.length) {
  console.error(`Chronicles encyclopedia: ${problems.length} problems`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
if (CHECK) {
  const stale = [...files].filter(([name, text]) => !existsSync(join(OUT, name)) || readFileSync(join(OUT, name), 'utf8') !== text).map(([name]) => name);
  const extra = existsSync(OUT) ? readdirSync(OUT).filter((name) => !files.has(name)) : [];
  if (stale.length || extra.length) {
    console.error(`Chronicles encyclopedia is out of date (${[...stale, ...extra].join(', ')}). Run: npm run chronicles:encyclopedia`);
    process.exit(1);
  }
} else {
  if (existsSync(OUT)) for (const name of readdirSync(OUT)) if (!files.has(name)) rmSync(join(OUT, name));
  mkdirSync(OUT, { recursive: true });
  for (const [name, text] of files) writeFileSync(join(OUT, name), text);
}
const total = articles.reduce((n, a) => n + a.words, 0);
console.log(`Chronicles encyclopedia: ${articles.length} articles, ${total} words, ${withheld.length} gated on the Prologue, ${categories.size} shelf categories, ${unlinked} links to them drawn as text in the public modules${CHECK ? ' (up to date)' : ''}`);
