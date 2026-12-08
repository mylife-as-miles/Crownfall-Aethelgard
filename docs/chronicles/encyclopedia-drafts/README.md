# Chronicles encyclopedia drafts

Source articles for a deep encyclopedia of the four powers. **Nothing here is approved, and nothing
here is shown by the game.** Every article is a working proposal awaiting the creator. The eleven
approved records in `shared/chronicles/content.ts` are untouched.

Start with `LORE_HANDOFF.md`. The other entry points:

| File | Purpose |
| --- | --- |
| `_meta/SOURCE_OF_TRUTH.md` | What is established, unapproved, contradictory, unanswered or new |
| `_meta/WORLD_BIBLE.md` | The shared frame: names, dates, offices and outcomes every article keeps to |
| `_meta/manifest.psv` | One line per article: id, title, classification, years, brief |
| `INDEX.md`, `graph.json` | Generated index and relationship graph |
| `CHRONOLOGY.md` | Master chronological register |
| `RELATIONSHIPS.md` | Institutions, houses and people, and how they stand to each other |
| `CONTINUITY_AUDIT.md` | Contradictions found and how the drafts treat them |
| `APPROVAL_QUEUE.md` | Decisions asked of the creator |
| `tools/check-drafts.mjs` | Validates every article; `tools/build-index.mjs` regenerates the index and graph |

Articles live in `aethelgard/`, `korvenia/`, `solforiz/`, `kwind-09/`, `shared/` and `sources/`, one
file per article, named `<id>.md`.

## Article format

Front matter is a restricted YAML that the checker parses line by line: one key per line, lists in
flow form on one line, strings in double quotes where they contain a colon.

```markdown
---
id: aeth-house-sorn
title: "House Sorn"
scope: aethelgard
nation: aethelgard
collection: atlas
category: houses
subcategory: great-houses
canonStatus: working-proposal
label: disputed
spoiler: adjacent
timeline: [{"from": -480, "to": 33, "note": "wardenship of the crags to the present"}]
eventIds: [year-0, years-1-12]
related: [aeth-first-born, aeth-wyrm-geld, aeth-marrow-binding]
sourceIds: [src-crag-book, src-seven-that-remained]
provenance:
  established: "Opening film: the eldest house claims dominion over the First-Born (E3)."
  unapproved: "none"
  new: "Seat, head, the wyrm-geld, the wardenship before the Fall."
---

Lead paragraph: what the subject is and why it matters, in three or four sentences.

## A section

Body. Link other articles as [[aeth-first-born]] or [[aeth-first-born|the First-Born]].

> **Disputed.** A claim on which nations or houses differ, with who says what.

## Accounts and sources

Which in-world sources tell this, and where they disagree.
```

| Field | Values |
| --- | --- |
| `id` | Kebab-case, unique, equal to the file name. Prefixes `aeth-`, `korv-`, `solf-`, `kwind-`, `shared-`, `src-` keep ids clear of the approved record ids |
| `scope` | `aethelgard`, `korvenia`, `solforiz`, `kwind-09`, `cross-kingdom` |
| `nation` | A `ChronicleNationId`; omitted when the scope is `cross-kingdom` |
| `collection` | The proposed `ChronicleCollectionId`: `atlas`, `interregnum`, `laws`, `contested` |
| `category`, `subcategory` | From the manifest |
| `canonStatus` | Always `working-proposal`. The checker refuses a creator-granted status |
| `label` | The article's overall in-world reliability: `recorded`, `disputed`, `testimony`, `rumor` |
| `spoiler` | `public`, or `adjacent` for articles that touch the public record of Year 12 |
| `timeline` | JSON list of spans. Years count from the Crownfall; negatives are before the Fall |
| `eventIds` | Approved anchors the article touches: `year-0`, `years-1-12`, `year-19`, `year-33` |
| `related` | At least three other article ids |
| `sourceIds` | In-world sources (`src-…`) the article draws on |
| `provenance` | Three lines: what is established, what is existing-unapproved, what is new here |

Inside the body, a blockquote that opens with a bold label marks a single claim's reliability:
`> **Recorded.**`, `> **Disputed.**`, `> **Testimony** (source id).`, `> **Rumor.**`

## Writing standard

- A serious historical reference: concrete, dated, specific. Institutions have procedures; decisions
  have costs; ordinary people appear in every article about power.
- Each nation tells shared events differently. Say who says what.
- No article resolves an unanswered question from `SOURCE_OF_TRUTH.md` §5.
- Follow the rules of the house in `WORLD_BIBLE.md` §0, including the forbidden letter-strings.
- 600 to 1,000 words for an ordinary article, up to 1,500 for a hub, 300 to 500 for a source.

## Checks

```sh
node docs/chronicles/encyclopedia-drafts/tools/check-drafts.mjs
node docs/chronicles/encyclopedia-drafts/tools/build-index.mjs
```
