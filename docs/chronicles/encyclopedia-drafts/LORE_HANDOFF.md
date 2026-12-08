# Lore hand-off

The Chronicles encyclopedia drafts: where they stand, what is left, and how to use them.
Branch `chronicles/encyclopedia-four-powers` (from `main` at `8cfeee77`). 20 November 2026.

**Nothing here is approved, and the game shows none of it.** Every article is `canonStatus:
working-proposal`. `shared/chronicles/` is unchanged: the eleven approved records, the registry and
the tests are exactly as on `main`.

## 1. State

| | Planned | Written | Words |
| --- | ---: | ---: | ---: |
| Aethelgard | 45 | 45 | 55,783 |
| Korvenia | 42 | 42 | 49,122 |
| Solforiz | 43 | 43 | 55,623 |
| Kwind-09 | 43 | 43 | 51,774 |
| Between the powers | 44 | 44 | 56,889 |
| In-world sources | 16 | 16 | 6,865 |
| **Total** | **233** | **233** | **276,056** |

Both draft checks ran. The checker reports **No problems.** The regenerated index has 5,223
edges and every article has at least one inbound link.

- All thirteen missing drafts are present. The Korvenia overview's quoted body was compared
  directly to the approved record. A draft checker lookup was corrected.
- The six unreported batches now have inventories in `_meta/WRITER_REPORTS.md`.
- `CONTINUITY_AUDIT.md` §3 records the cross-article findings and revisions. The seven
  adjacent drafts and the flagged passages received a targeted reading. Whole-corpus screening
  covered timeline, names, figures, links and editorial self-reference. It did not amount to a
  second reading of every sentence.
- `RELATIONSHIPS.md` records offices, allegiances and ties and includes a concordance. Its
  name index should be checked for one-off names before treating it as complete.
- The private verifier described in `docs/chronicles/WORK_STATUS.md` §5 is unavailable in
  the repository. It has not run.


**21 November 2026 (Claude).** The thirteen articles written to close the gap were rewritten to the
depth of the rest (1,180–1,300 words each): `aeth-oswyn-of-stanhyrst`, `aeth-fall-on-the-capital`,
`aeth-reprisals`, `aeth-leofric-bocland`, `aeth-seven-claims`, `korv-house-dravignac`,
`korv-house-corvaille`, `korv-vesper-schism`, `korv-night-of-hook-words`, `korv-red-hour-riots`,
`solf-kharzani`, `shared-five-scripts`, `shared-older-than-the-crown`. The two adjacent articles
among them were read line by line against the public record; a paragraph on watches kept on the
rookery bells after Year 12 was cut from `aeth-fall-on-the-capital` because it drew attention to
the bells of that night. *The Night of Hook Words* now describes the effects on the stricken
(collapse, fever, lost speech; six dead), which `korv-true-names` deliberately does not: the
creator should decide whether name-curse effects may be described (queue item E13). Ichor is
counted in casks throughout.

## 2. Creator review

1. Run the private verifier and review Section A of `APPROVAL_QUEUE.md`. The seven adjacent files
   are still held for creator review.
2. Review the new proposals in Section E of the queue. The closed sovereign hearings, the Register
   figures, the scale of the Stack and the Aethelgard levy estimates are consequential decisions.
3. A full second reading of the prose and confirmation of one-off names remain open. The date
   screen compared explicit dates to the master chronology. Approximate, implied and reported
   dates still need to be evaluated in context during that reading.

## 3. Rules that must hold

From `_meta/SOURCE_OF_TRUTH.md` and `_meta/WORLD_BIBLE.md` §0:

- No capital is named. No High Sovereign is named. No reigning head of state is named in Year 33.
- Year 12 in Aethelgard appears as the public record only.
- No article gives a reason for the rules of the board, says what the Crown did or why it failed,
  what the eclipse lets in, or what is inside Foundry Sector 09.
- Nothing on the Wyrdmark, the visitor or the archive.
- No article takes a creator-granted status, and no approved string is edited or paraphrased as new
  approved text.
- The forbidden letter-strings in the brief's hard rule 5. Run the checker before every commit.
- The four anchors (Year 0, Years 1–12, Year 19, Year 33) do not move.

## 4. For the engineering agent

### What the corpus is

One Markdown file per article under `aethelgard/`, `korvenia/`, `solforiz/`, `kwind-09/`, `shared/`
and `sources/`, with the front matter described in `README.md`. `_meta/manifest.psv` is the list of
record.

### Getting it as data

```sh
node docs/chronicles/encyclopedia-drafts/tools/export-corpus.mjs --out <file.json> [--plain]
```

writes one JSON document, `{ schema, count, entries[] }`. Each entry has the fields of
`ChronicleEntry` (`shared/chronicles/types.ts`) and the encyclopedia's own:

| Field | Meaning |
| --- | --- |
| `id`, `collection`, `canonStatus`, `label`, `title`, `body`, `nation?`, `eventId?`, `sourceIds` | As `ChronicleEntry`. `body` is Markdown. `eventId` is the first of `eventIds` |
| `scope`, `category`, `subcategory` | Classification for browsing |
| `spoiler` | `public` or `adjacent` |
| `eventIds` | Approved anchors touched: `year-0`, `years-1-12`, `year-19`, `year-33` |
| `timeline` | `[{ from, to?, note? }]`, years from the Crownfall, negative before it |
| `related`, `links` | Curated neighbours, and every wiki-link target in the body |
| `summary`, `lead`, `sections[]` | First paragraph as plain text; the lead; `{ heading, markdown }` per section |
| `claims[]` | `{ label, sourceId?, markdown }` for each labelled blockquote in the body |
| `provenance` | `{ established, unapproved, new }` |
| `text` | With `--plain`: the body without Markdown or link syntax |

The output is generated. Do not commit it beside the articles.

### How it maps onto the Chronicles architecture

| Architecture (`docs/chronicles/ARCHITECTURE.md`) | Drafts |
| --- | --- |
| `ChronicleEntry` and `validateChronicleProposal` (§4.1) | Every exported entry passes the proposal rules: kebab-case id, an unapproved status, a known collection, label and nation. Ids are prefixed so none can shadow an approved record |
| `ChronicleCollectionId` | `collection` proposes `atlas`, `interregnum`, `laws` or `contested`. 233 long articles will not fit the three approved exhibits as they stand; the encyclopedia needs its own browsing surface, and `category` / `subcategory` are meant for it |
| `HistoricalEvent` (§4.3) | `eventIds` and `timeline`; `CHRONOLOGY.md` is the authority for dates |
| `HistoricalSource` and `SourceStatement` (§4.3) | The 16 `src-…` articles are the sources; `sourceIds` cites them; `claims[]` carries per-statement labels |
| `ChronicleLabel` | `label`, and the label on each claim. The four approved names are used unchanged |
| `SourceReliability` (§3) | Not assigned. Its on-screen names are unapproved; a claim's `label` is the nearest thing |
| Content policy (§7) | With `showUnapproved: false` none of this is visible, as designed |
| Wiki-links `[[id]]` and `[[id|text]]` | Resolve against `id`. `graph.json` has every edge as `related`, `link` or `source` |

### What the engineering work should not do

- Do not add any of this to `shared/chronicles/proposals/` or the registry until the creator has
  answered section A of `APPROVAL_QUEUE.md`. The hashed guard scans every exported string of every
  `shared/chronicles` module; the drafts pass it today, and a re-check is one command.
- Do not show `spoiler: adjacent` entries in any build, draft builds included, until item A4 of the
  queue is answered.
- Do not render an article's text without its "Working proposal" marker.
- Keep the Quest text atlas in mind: the articles use typographic quotes, accents (é, ê, æ, þ, ð)
  and the en dash in year ranges.

## 5. Files

| File | What it is |
| --- | --- |
| `README.md` | Article format and checks |
| `_meta/SOURCE_OF_TRUTH.md` | Canon register: established, unapproved, contradictory, unanswered, new |
| `_meta/WORLD_BIBLE.md` | The shared frame |
| `_meta/manifest.psv` | The 233 articles with classification and briefs |
| `_meta/WRITER_BRIEF.md` | The standard and hard rules every article is written to |
| `_meta/WRITER_REPORTS.md` | What the batches coined, assumed and flagged |
| `CHRONOLOGY.md` | Master chronological register (hand-written head, generated register) |
| `CONTINUITY_AUDIT.md` | Source comparisons and the cross-article pass in section 3 |
| `APPROVAL_QUEUE.md` | Decisions for the creator |
| `INDEX.md`, `graph.json` | Generated index and relationship graph |
| `RELATIONSHIPS.md` | Offices, ties and the article-by-article name concordance |
| `tools/` | `check-drafts.mjs`, `build-index.mjs`, `export-corpus.mjs` |
