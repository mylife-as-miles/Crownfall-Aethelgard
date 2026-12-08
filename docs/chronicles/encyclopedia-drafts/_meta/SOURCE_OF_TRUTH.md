# Source-of-truth register

What the encyclopedia drafts may rely on, and how firmly. Compiled 20 November 2026 from `main`
(`8cfeee77`). Every article's `provenance` block points back to a row here.

Five classes are kept apart:

| Class | Meaning | May an article state it as fact? |
| --- | --- | --- |
| **E — Established** | Creator-approved text, or the creator's finished films and world bible | Yes, in the article's own words. Approved Chronicles strings are quoted verbatim or not at all |
| **U — Existing, unapproved** | In the repository, but marked there as a placeholder or working proposal | Only as a working proposal, with its origin named |
| **C — Contradictory or unreliable** | Sources disagree, or the source is an in-world account that later material undercuts | As a named dispute. Never silently resolved |
| **Q — Unanswered** | Nothing in the repository decides it | Not asserted. Articles write around it, or give rival in-world opinions |
| **N — New working lore** | Proposed in this assignment | Yes, inside articles whose `canonStatus` is `working-proposal`. Never promoted |

## Words that must not appear

Two guards apply to every file whose path contains `chronicles`, these drafts included.

1. `shared/chronicles/content.test.ts` holds six spoiler-guard phrases as hashes. They match as
   substrings after lower-casing, so they also forbid longer words that contain them. The drafts
   were checked against the hashes with `tools/check-drafts.mjs` (section 6 of `LORE_HANDOFF.md`),
   which reads the hashes from the test file and never stores the phrases. This register does not
   write them either. In practice they exclude: the word for the person holding the controller; the
   Story-mode protagonist's given name (which is also the High Korvenic word for "sky", so that word
   is avoided too); the opening film's two-word epithet for the last High Sovereign; one
   place-name from Chapter One; a six-letter adjective meaning "subject to death", with every word
   built on it; and a ten-letter noun for an imitated reality.
2. `docs/chronicles/WORK_STATUS.md` §5 describes a private verifier with its own short list. It is
   not in the repository, so it has **not** been run on these drafts. The drafts write "visitor" or
   "viewer" as that section requires. Running it is the first item for the creator's desk.

## 1. Established (E)

### E1 — Approved Chronicles copy (`shared/chronicles/content.ts`)

Eleven records, three exhibit titles and four reliability labels. Frozen. The drafts never restate
them as new text: an overview article quotes its nation's record verbatim under the heading
*Approved record* and builds beside it.

| Record id | What it fixes |
| --- | --- |
| `korvenia` | A duchy of masks and bells beneath a violet eclipse; the Veiled Archduke, a title passed by inheritance; guarded true names; ward-bells against what the eclipse lets in; High Korvenic at court, Vesper-Cant in the streets; the Gambit as *Le Jeu des Rois Morts* |
| `solforiz` | A sulfur desert where an inland sea once boiled; Ignition Imams keep the faith and the engines; navigators see four seconds ahead, and anything further is Mirage; Kharzani; the *Qimar al-Malik* |
| `aethelgard` | Seven Great Houses share a Blood-Throne; riders bound to the First-Born, beasts as old as the mountains; Old Aethel and High Drakonic; the *Cyning-Slieht* |
| `kwind-09` | A vertical city governed by the Board; wealth Cloud-side, labour Sump-side, workers as ledger entries; "09" is Foundry Sector 09, now sealed behind Aether fog; Kwind-Pidgin; Protocol K-GAMBIT.09 |
| `year-0` | The High Sovereign's Sovereign Crown, an astral engine, tore itself apart; the calendar begins with the fall |
| `years-1-12` | The Scavenger Wars: the four powers fought over the Crown-Shards |
| `year-19` | The Concord of Cinders, an uneasy armistice signed at Vane, a spire on the borders where the four powers meet |
| `year-33` | Now: the shards grow unstable, the truce is failing, a generation has no memory of the old order |
| `why-representatives` | Unsettled claims go to the board, sixteen living representatives a side; the outcome decides land, passage, custody, even sovereignty; what follows is politics |
| `the-muster` | A nation's sixteen are drawn from its banners; great houses send champions, minor houses send levies, and levies stand in the front rank |
| `law-of-the-pawn` | A pawn may become anything but a king |

Reliability labels (approved names and meanings): **Recorded** (accepted by all four nations),
**Disputed** (nations or houses tell it differently), **Testimony** (one named source's account),
**Rumor** (unverified talk).

### E2 — The approved painted map (`main game/public/assets/chronicles/chronicles-map.webp`)

- Korvenia in the north-west: a cliff city of spires and waterfalls under the eclipse.
- Aethelgard in the north-east: volcanic peaks, a walled fortress city, standing stones, First-Born in the air.
- Kwind-09 in the south-west, on the coast: foundry towers; the label *Sump-Levels* at the waterline.
- Solforiz in the south-east: volcanoes, lava pools, stepped ziggurats; the label *Scorched Caliphate*.
- One named feature: the **River of Dead Kings**, running south from the northern falls between Korvenia and Aethelgard.
- A wooded ridge runs down the middle. Nothing marks the centre, and Chronicles decision D9 forbids marking it.

### E3 — The opening film (public; plays when the game starts)

Narration, `crownfall-opening.mp4`. Facts it fixes:

- Every kingdom remembers the last High Sovereign. No tomb was found and no successor was acknowledged; afterwards "men began to claim what had been his".
- The Crown shattered thirty-three years ago. The Scavenger Wars followed. Four great powers endured.
- Aethelgard: ancient mountains, immense forests, seven families who held that blood alone gave the right to govern.
- The Seven's charges: one commanded the armies, one guarded the grain, one controlled the roads, one forged the weapons, one kept the laws and the blood registries, one held the frontiers, and the eldest claimed dominion over the First-Born. Each thought the others unworthy to rule.
- "Long before the fortresses, the First-Born haunted these lands." Settlements vanished. Then one Great House proclaimed it could master them. Few asked how, or why protection grew more costly every year.
- Ancestry decided where a man lived, whom he married and whether his word was believed. The unrecognized served the houses that denied them protection.
- The Seven turned on one another: accusations, executions, reprisals.
- The King's Gambit "offered another way": sixteen living representatives against sixteen. In Aethelgard only the Seven may raise knights, bishops and rooks; a queen may be lent between them to seal a marriage or a debt; houses the registries will not recognize (Ealdholt among them) may raise only pawns and must borrow the rest from the Seven, at a price.
- The board decides land, passage, custody and the right to govern, but it can only declare a victor. Every judgment became another reason for hatred.
- In Year 33 the Seven prepare for another war; each claims the throne.
- The film's own title for this history is the chronicle of **the Seven That Remained**.

### E4 — The Linguistic Atlas (`Crownfall_VR_The_Ash_and_Aether_Linguistic_Atlas.pdf`)

Its charter says the historical names, the Year 0–33 timeline, key terms and social customs follow the
creator's world bible, while paradigms, word lists and sample texts are production proposals. The
drafts therefore treat its **setting statements and "inherited" terms as established**, and its
**coined vocabulary as existing-unapproved** (U3).

- **Year 0.** The engine exploded *in the capital*. It turned the sea to sulfur, bent shadow over Korvenia, woke the First-Born and isolated the ninth imperial foundry behind raw Aether fog.
- **Years 1–12.** Every province coined names for the shards while hiding what they could do.
- **Year 19.** The Concord stabilised trade but not trust. Interpreters and multilingual mercenaries became essential professions.
- **Year 33.** Shards destabilise; power grids fail; the four nations have different words for legality, sacrifice, citizenship and the idea of a king. The shared date is written "Year 33 A.I.".
- **The old order** was an empire with imperial administration, a prestige written medium, provincial languages and nine numbered foundries. The four languages are older than the Fall.
- **Shards** were thought inexhaustible. One shard can serve as spell conduit, fuel catalyst, graft catalyst or computational substrate.
- **Vane** is a contact hub for languages. The Atlas declines to give it a place on the map.
- **Korvenia.** Eternal violet eclipse; citywide ward-bells (the Carillon, rung hourly); a state-monitored **Tithe of Memory**; first-person avoidance spreading from spell tribunals; three metaphysical classes (Lucid, Veiled, Fractured) assigned by tribunal; the **Concoction**, a blood-ink elixir, and its corruption **La Fêlure**; identity written as persona + office + bell number, with the Tarot identity as public legal persona; the court title *L'Archiduc Voilé*, with *Grand-Duc Voilé* as its domestic constitutional rendering.
- **Solforiz.** The Sea-Boiling took six seconds; **Ichor-9** (spoken *Ikhuur*); the navigator's four-second sight taken with a dose of Ichor, and its overdose; **Ziggurat-Rigs**, city-sized mobile battleships, and fortress-rig siege units; the **Ash-Caliph** as temporal head beside the Ignition Imams; engine refusal as a religious offence; freshwater rations; leviathan-carcass refineries; an older maritime culture whose sea vocabulary survives.
- **Aethelgard.** **Marrow-Grafting** (*Mearh-Gebind*) from Years 3–12 joins rider and beast; the bonded speak in the dual; if the rider dies the beast goes feral, and if the beast dies the rider usually dies; a survivor is **Un-mearod** and distrusted; rookeries in volcanic crags (the **Weir-Crags**); the titles **Wyrm-Ward** and the ceremonial **King-upon-the-Cinder**; the **Vaer-Kin**, the marrow-tethered elite; village law was mostly oral before the Scavenger Wars. The First-Born are called dragons in its own notes.
- **Kwind-09.** In Years 0–2 the Board locked the blast doors and liquidated the governor; it keeps the "09" to assert continuity of property rights while rejecting imperial sovereignty; the **Chairman-General**, life-supported head of the Board; altitude as property (**Altitude Credit**, lift-law, tierfall); pressure-chits, coil-rent, neural-valves, Valve-Runners; public speech without "I"; the legal gulf between a recorded negative and NULL; Sump-side counter-speech, rail-saints and hiss-saints.
- **Names for the arena.** *Échiquier de Sang*, *Mahraq*, *Wæl-Tafel*, *Giban-Grid*.
- **From the grammar notes** (read in full on a second pass). Korvenia: true names are kept in sealed
  tablets; a spoken "I" inside the wards can anchor a curse, so citizens say "this mask"; a bond name is
  house epithet + Arcana role + serial bell; memory-certified testimony can be revoked after a tithe.
  Solforiz: a Seen report covers "four heartbeats", and one that fails stains the navigator's
  oath-register for good. Aethelgard: some houses hold a rider who outlives the beast to be legally
  dead, to be buried in effigy before returning home; no king may legislate whether a rider says "I";
  a command counts only when the beast's answering pulse overlaps it. Kwind-09: **the Chairman-General's
  office is the governor's title rebranded**; confusing a recorded negative with NULL is an audit
  offence; debtors are addressed by identifier, not name.
- **What the Atlas does not hold.** Its general word lists (about 430 entries a language) translate one
  shared list of everyday meanings and add no setting facts; the setting is in the charter, the
  timelines, the language-ecology and grammar notes, the cant codebook, the cultural-term blocks, the
  field texts and songs, the translation hazards and the canon desk. All of those were read.

### E5 — Public story description (`shared/menu/opening-film.ts`, README)

The prologue's public summary: "the coup of the twelfth year, the curse the Seven never knew they
made", an orphan of Ealdholt who rises through the King's Gambit and dies on the road home. Its
detail is protected (section 3). Army rosters in the README name each nation's six pieces
(for example Korvenia's Sovereign Grand Duke and Archmagistra, Solforiz's Ash Matriarch and Sulfur
Oracle, Kwind-09's Chairman and Charter Holder).

## 2. Existing but unapproved (U)

| Ref | Where | What | Its own status |
| --- | --- | --- | --- |
| U1 | `shared/legacy/content/nations.ts` | Epithets and summaries for the four nations; the rule that **capitals stay unnamed** ("the capital") | "working placeholders pending creator approval" |
| U2 | `shared/legacy/content/houses.ts`, `muster.ts` | Houses Ombreval and Vaudrenne (Korvenia), Qarathun and Azhemar (Solforiz), Stanhyrst and Hildmere (Aethelgard), Kanemura-Lok and Takara-Hui (Kwind-09), their seats, temperaments and named representatives; Muster file claims | "working placeholders pending creator approval" |
| U3 | Linguistic Atlas | Coined vocabulary and cultural terms beyond the inherited ones (for example *sonneur*, *shurachrome*, *ban-sanger*, *hiss-saint*) | "production proposals … open to final canon review" |
| U4 | `shared/legacy/aethelgard/observer/neighbour-houses.ts` | Ealdholt's neighbours: Stanhyrst Barrow (the Old Fire, the Barrow-stones), Hildmere Ford, Holtmere Market, Thornhallow; Ealdholt's church, reeve and well | Creator's direction of 10 November for the neighbours; wording unapproved |
| U5 | `shared/legacy/content/copy.ts` | Classic matches (the taken lay down arms and leave unharmed) and Muster conflicts (captives held until a later victory; the wounded recover) | Working copy |
| U6 | `shared/legacy/content/names.ts` | Banner-name and given-name pools | Placeholders. **The drafts use none of the banner names**, so a visitor's own house never collides with an article |
| U7 | `docs/chronicles/ARCHITECTURE.md` §4.3 | The Debt of Blackmere, the creator's illustrative contested event | Working proposal, always labelled "Authored example"; no detail is written yet |
| U8 | Soundtrack titles | *Cyning Slieht*, *La Fêlure Demeure*, *Le Roi Muet*, *Slay the Iron Slave*, *Krom Shahid*, *Sanguis et Terra* | Published music; used only as flavour for in-world song titles |

Stanhyrst and Sorn are confirmed as Great Houses by the prologue film; Hildmere is not called
Great anywhere.

## 3. Protected story material (never written into an article)

The Story-mode prologue, Chapter One (`web/src/campaign/content/`) and the Two Bells script
(`docs/story/wyrdmark/refs/`) hold the reserved narrative. The drafts use the **public record of
Year 12 only**: Lord Oswyn of Stanhyrst held the High Seat, proposed to break the laws that called
some blood lesser, six houses sealed the reform and House Sorn did not; a First-Born fell on the
capital the night before the vote; the histories written by dawn record a reckless lord, a rookery
disaster, and a wife and infant son among the dead.

No article states or hints at what the prologue adds to that record, names the protagonist or the
people who raised him, describes the Wyrdmark, or says anything about what the visitor is, where
the archive stands or who made it (`ARCHITECTURE.md` §7). Articles that touch Year 12 carry
`spoiler: adjacent` and are listed in the approval queue for a line-by-line read.

The architecture's other prohibitions are kept as follows:

| Prohibition | How the drafts keep it |
| --- | --- |
| Invented capitals | No capital is named. Each nation has "the capital"; the seat of the High Sovereign is "the old capital", and no article says where it stood |
| Invented borders | No border line is described. Marches, roads and disputed districts are named, never surveyed |
| Invented rulers' names | No reigning head of state is named in Year 33, and no High Sovereign is named at all. Historical lords, magistrates, admirals and directors are named, as working proposals. This is the one place the assignment asks for more than §7 allows, so it heads the approval queue |
| A Muster constitution presented as law | Muster custom is described as practice that varies by nation and is argued over |
| In-world reasons for the chess rules | None is given. Articles record what each nation *says* about the rules and label it Disputed or Rumor |

## 4. Contradictions and unreliable accounts (C)

Each is examined in `CONTINUITY_AUDIT.md`. In brief:

| Ref | Conflict | Treatment |
| --- | --- | --- |
| C1 | **When the First-Born arrived.** Approved copy and the film: as old as the mountains, haunting the land "long before the fortresses". Atlas: "awakening ancient First-Born" in Year 0, bonds from Years 3–12 | Both hold if the beasts are ancient, lay dormant through the old order and woke at the Fall. Articles say so as the common account and keep the dispute over *why* they slept |
| C2 | **When a house "mastered" them.** The film places the proclamation in a legendary past; the Atlas dates marrow-grafting to Years 3–12 | Sorn's old wardenship of the crags (before the Fall) is kept apart from the proclaimed mastery (after it). The film's "Then" is read as after the awakening |
| C3 | **Archduke or Grand Duke.** Approved copy: Veiled Archduke of a Grand Duchy. Roster: "Sovereign Grand Duke" | The Atlas's canon desk already rules: *Archiduc* is the inherited court title, *Grand-Duc* the constitutional one. Articles follow it |
| C4 | **What "09" is.** Approved copy: Foundry Sector 09, "now sealed behind Aether fog". Atlas: the foundry that "survived sealed behind blast doors"; also "Foundry District 09" | Unresolved between "the city is the sector" and "the sector is a sealed part of the city". Articles keep both as rival readings of the Board's own wording |
| C5 | **What a capture is.** Films and battle scenes show death on the board. My Legacy's copy has the taken yield unharmed in Classic matches and held captive in Muster conflicts | Articles describe *grades of stakes* as a working proposal and state plainly that the nations do not agree on what the board is owed |
| C6 | **The throne.** Approved copy: the Seven "share" a Blood-Throne. Prologue summary: "how the Seven took its throne". Year 12: one lord "held the High Seat" and is addressed as king. Year 33: "each claims the throne" | A shared throne with one presiding seat that has not been safely filled since Year 12 fits all four statements. Proposed, not asserted |
| C7 | **The histories of Year 12** | By the prologue's own account they were written by dawn. Articles give them as the record and mark them `adjacent` |
| C8 | **Vane's position.** Approved copy: on the borders where the four powers meet. Atlas: not an asserted centre. D9: nothing marks the centre | No article locates Vane more closely than the approved sentence |

## 5. Unanswered questions (Q)

Nothing in the repository decides these, and the drafts do not decide them either.

1. Where the old capital stood, and whether any present capital is the same city.
2. Who or what the last High Sovereign was, how long the line ran, and what became of the body.
3. What the Sovereign Crown did while it worked, and why it failed.
4. The names of five of the Seven Great Houses, and which house holds which charge (only Sorn's is given).
5. Who, if anyone, holds the High Seat in Year 33.
6. Who the present Veiled Archduke, Ash-Caliph and Chairman-General are.
7. How old the King's Gambit is, who first judged it, and who arbitrates it now.
8. What the eclipse lets in.
9. What lies inside Foundry Sector 09.
10. Whether Hildmere is a Great House, and whose banner Ealdholt's neighbours follow.
11. What happens to a representative taken on the board when the stakes are highest.
12. The Wyrdmark. It is kept apart from the four powers, and **no article is drafted for it**.

## 6. New working lore (N)

Everything else in the drafts. `WORLD_BIBLE.md` holds the frame the articles share: the dating
convention before the Fall, the provinces of the old order, the five proposed Great Houses, the
noble houses, combines and lineages of the other three powers, the campaigns of the Scavenger
Wars, the terms of the Concord, and the named people. Every such article is `canonStatus:
working-proposal`. `APPROVAL_QUEUE.md` lists the decisions it asks of the creator, largest first.
