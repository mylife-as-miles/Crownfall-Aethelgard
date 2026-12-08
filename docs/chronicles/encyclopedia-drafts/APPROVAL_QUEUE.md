# Creator approval queue

Everything in the drafts is a working proposal. This file lists the decisions that would let it
become more than that, ordered so that the earliest answers unblock the most text. A decision can
be "yes", "no", or "change to …"; the last column says what follows.

How to answer: reply by number. Nothing ships until `canonStatus` is changed by the creator, and
`CHRONICLES_CONTENT_POLICY.showUnapproved = false` hides every one of these articles in any case.

## Answered

The creator's answers, 21 November 2026. An answer settles a rule or the reader; it approves no
article. Every article keeps its working-proposal status until the creator changes it.

| # | Answer | What changed |
| --- | --- | --- |
| A1 | **Yes: historical people may be named.** | `ARCHITECTURE.md` §7 now forbids only invented capitals, borders, and the names of a High Sovereign or reigning head of state. The drafts keep their named lords, admirals, magistrates, directors and house heads. |
| A3, A4 | **The Year 12 articles unlock after a story point.** The only story point the game records is the watched Prologue, which is also where the public record of Year 12 is told, so they unlock there. | The six `adjacent` articles and `src-seven-that-remained` are built into modules of their own, loaded only once the Prologue has been watched, on desktop and on Quest. Before that nothing about them is in memory and the public modules never name them. They remain working proposals: with the content switch off they never show. A later chapter can replace the Prologue as the gate once the game records chapter completion. |
| — | **The name is "The Chronicles Library".** | Header, doorway, breadcrumb and Quest panel. |
| — | **The library's interface wording is approved as written** (Shelve by Subject, Title, Era, Length; Reading now, Bookmarked, Marked, Read through, Not opened; "From the shelves of"; "Turn the page to begin"). | Recorded in `shared/chronicles/encyclopedia/interface.ts`. |

Still open: A2 (the private content verifier), sections B to E, and a line-by-line reading of the
Year 12 articles, which A3 asked for and which unlocking does not replace.

## A. Decisions that conflict with an existing rule

| # | Decision | Why it is first | If the answer is no |
| --- | --- | --- | --- |
| A1 | **May historical people be named?** `ARCHITECTURE.md` §7 forbids "invented capitals, borders or rulers' names". The drafts name no capital, no border, no High Sovereign and no reigning head of state, but they do name earlier lords, admirals, magistrates and directors, and the heads of houses in Year 33 | The assignment asks for dynasties and biographies; §7 was written for short exhibit captions | Named figures are reduced to offices and epithets. About 40 articles change; the three biographies of Aethelgard lords and the house articles change most |
| A2 | **Run the private content verifier** (`WORK_STATUS.md` §5) over `docs/chronicles/encyclopedia-drafts/`. It is not in the repository, so the drafts were checked only against the hashed guard in `content.test.ts` | It can reject words the drafts cannot know about | Each rejected word is replaced; the checker gains the rule |
| A3 | **The six `adjacent` articles** (`aeth-high-seat`, `aeth-blood-law`, `aeth-house-sorn`, `aeth-house-stanhyrst`, `aeth-oswyn-of-stanhyrst`, `aeth-fall-on-the-capital`) and the source `src-seven-that-remained` give Year 12 as the public record. Please read them line by line | They sit next to the protected story | Any line that says too much is cut; if the public record itself should not be in Chronicles, the six articles are withheld |
| A4 | **Is the public record of Year 12 itself fit for Chronicles?** It is taken from the prologue's own words for what "the histories" say | Until this is answered the six articles should stay unshown even in draft builds | Withhold them and remove Year 12 rows from the registers |

## B. The frame every article rests on

| # | Proposal | Articles affected | Notes |
| --- | --- | --- | --- |
| B1 | **Dating before the Fall** as "BF", and the Crowning at 641 BF | All pre-Fall history (about 30) | Any other era length only changes numbers |
| B2 | **The old order as four provinces**: the North-Ridge, the Vesper See, the Sahir Admiralty, the Foundry Coast. "North-Ridge", the governor and the nine foundries are in the Atlas; the other names are new | `shared-old-order`, `shared-four-provinces`, each nation's early history | |
| B3 | **The five unnamed Great Houses and all seven charges**: Garmund (armies), Stanhyrst (grain), Ladwyn (roads), Isenhald (weapons), Bocland (laws and registries), Wardric (frontiers), Sorn (the First-Born, established) | All of Aethelgard | The single largest naming decision. The film gives the charges and names only Sorn's |
| B4 | **Twelve houses to seven** as the meaning of "the Seven That Remained" | `aeth-lost-houses`, `aeth-kin-strife` | |
| B5 | **The High Seat left empty since Year 12**, with the Seven ruling in common, as the way "share a Blood-Throne", "held the High Seat" and "each claims the throne" all hold | `aeth-high-seat`, `aeth-blood-throne`, `aeth-seven-claims` | Who rules Aethelgard now is the creator's to decide |
| B6 | **The Reprisals dated to Years 13–18**, ending in a Board-Peace in Year 19 | `aeth-reprisals`, `aeth-cyning-slieht` | The film gives the violence; the dates are new |
| B7 | **Korvenian rulers known by persona only**, because the ruling line's true name is sealed; two earlier Archdukes; the Veiling in Year 2 | `korv-veiled-archduke`, `korv-veiled-succession`, `korv-archduke-closed-door` | Keeps the reigning Archduke unnamed without leaving a gap |
| B8 | **Four new Korvenian houses** (Morlaincourt, Sevremont, Dravignac, Corvaille) beside Ombreval and Vaudrenne; the four schools; the Conclave of Masks; the tithe commuted to coin by the rich | All of Korvenia | |
| B9 | **The Ash-Caliph acclaimed by Three Keys** (Imams, rig-lords, Well-Trust); two earlier Caliphs by epithet | All of Solforiz politics | |
| B10 | **Four new Solforiz lineages** (Tarkhun, Sabbakh, Dhuraym, Nishaq) beside Qarathun and Azhemar; the Ash Matriarchs as holders of the ration seals | All of Solforiz | "Ash Matriarch" is a roster name; the office is new |
| B11 | **A Board of nine seats with Seat Nine empty**, and seven combines (five new: Mizuhara-Trent, Shiraishi-Cole, Tsang-Marlowe, Hoshino-Drake, Ogawa-Sterne) | All of Kwind-09 | |
| B12 | **"The Stack"** as the name of the vertical city | Kwind-09 | The approved record gives no name |
| B13 | **The campaigns of the Scavenger Wars**, eight named episodes | `shared-scavenger-wars` and eight campaign articles; echoes in every nation | |
| B14 | **The Concord's seven articles**, and the Board Article as the place the Gambit becomes treaty law | `shared-concord-of-cinders`, `shared-articles-of-the-concord` | The approved Laws records do not date the practice |
| B15 | **Events of Years 20–33** (Salt Road Passage, Shift-Bell Rising, Redline Accords, Twin Keys, Fifth-Second Heresy, Red Hour Riots, the Guttering, the Vane Walkout) | About 25 articles | |
| B16 | **Sixteen in-world sources** with keepers and biases | `sources/` and every `sourceIds` list | These map onto `HistoricalSource` in `ARCHITECTURE.md` §4.3 |

## C. Questions the drafts leave open on purpose

The articles write around these. An answer from the creator would let the relevant articles say more.

| # | Question | Where it bites |
| --- | --- | --- |
| C1 | Where the old capital stood, and whether any present capital is the same city | `shared-crownfall`, `shared-old-order`, every nation's "capital" article |
| C2 | Anything about the last High Sovereign beyond "no tomb, no acknowledged successor" | `shared-high-sovereign` |
| C3 | What the Sovereign Crown did, and why it failed | `shared-sovereign-crown`, `shared-unstable-shards` |
| C4 | Whether the First-Born slept through the old order and woke at the Fall (the drafts' reading of two sources) | `aeth-first-born` |
| C5 | What "09" is: the city, or a sealed part of it | `kwind-foundry-sector-09`, `kwind-seat-nine` |
| C6 | What a capture costs at the highest stakes | `shared-what-the-board-is-owed` and each nation's Gambit article |
| C7 | The age of the Gambit and who its Arbiters answer to | `shared-origins-of-the-gambit`, `shared-arbiters` |
| C8 | Whether Hildmere is one of the Seven. The drafts make it a banner house under Wardric | `aeth-house-hildmere`, `aeth-house-wardric` |
| C9 | The Debt of Blackmere. No article was written; the slot is the creator's | `shared-great-judgments` leaves room for it |
| C10 | Whether the Wyrdmark should have any public entry. None was written | — |

## D. Smaller wording choices

| # | Choice |
| --- | --- |
| D1 | "The Cinders" for the shard-grounds, and that reading of the Concord's name |
| D2 | "The Middle Ridge" for the wooded spine on the painted map |
| D3 | "The Sahir" for the lost sea (it is the Atlas's Kharzani word for "sea") |
| D4 | "The Ignition" as the name of Solforiz's faith |
| D5 | "The Barrow Church" for the church whose towers stand in Ealdholt |
| D6 | "The Sworn Tongues" for the interpreters of Vane |
| D7 | "Wyrm-geld" and "board-price" for the two payments the opening film implies |
| D8 | Every coined name listed in `RELATIONSHIPS.md` under "Coined in the articles" |

## E. Decisions raised by the drafted accounts

| # | Proposal for review | What the answer affects |
| --- | --- | --- |
| E1 | Retain five sovereign claims entered under the Concord, of which three were re-entered at a lower grade and two were judged before closed galleries in Years 23 and 30. The terms and physical outcomes at the highest grade stay unresolved. | The Vane Register, the stakes and any later judgment that uses the higher grade |
| E2 | Retain the Register totals through Year 32 of 412 claims entered and 139 judged, with 86 bouts of honour, 51 Muster conflicts and two sovereign judgments. Separately, retain 212 held on the Held Roll, 61 for more than five years, and nine judgments unfulfilled in whole or part. | Vane, enforcement, the condition of the Concord and the families of the long-held |
| E3 | Set the proposed scale of the Stack at 144 floors above the datum and fourteen below, with nine plates. Keep the Year 30 Headcount of 1,840,000 registered units as the Audit Office's own count, with about 61,000 above the Clear Line and about 1,100,000 at or below the surge line. | The Stack, the Lift Authority, Cloud-side and the Sump. A different scale affects diets, services and travel as well as population. |
| E4 | Retain about 11,000 Aethelgard levy spears on paper and about 900 paid frost-wards in Year 33. Leave the number of bonded pairs as rival estimates of 41 and 53. | The Marshalate, the marches, the national muster and the balance of power between houses |
| E5 | Keep the Widow on the Fifth Degree, with the interruption affecting about two thousand hearths, most on the Fifth and Sixth Degrees. Use about four hundred hearths as the chancery's average extension per new bell. | The Cracked Hour, the Circuit Roll and the extent of the ward and repair debt |
| E6 | Retain the Night of Hook Words as a named reprisal with disputed evidence. The officers' handles, the ferryman's quittance and the Board's NULL entry establish different things. | The Audit of Vespers, the Night of Hook Words and Korvenian identity practice |
| E7 | Retain the proposed Reprisals incidents and the seven rival Year 33 cases individually, including the Bought Leaves, the road closures and the Year 18 parley. | The link between the vacancy, the Board-Peace and the Year 33 deadlock. This leaves the eventual holder of the Seat unanswered. |
| E8 | Treat Vane's unit of account for fuel as an assay-sealed standard Solforiz cask, preserving the nine-hundred-unit pledge in the Ichor Arrears. | Prices, tariffs and trade obligations. Confirm any other unit or conversion before introducing it into the accounts. |
| E9 | Retain the three protections of the Hearth Exemption, the thirty-sonnant commutation price and the two nonvoting Ward-Speakers. | The Red Hour Riots, Dravignac's farms, the Tithier and lower-ward standing |
| E10 | Keep the corporate separation between Valve-Runners' foundry origins and the early Board's combined security corps. Keep the Redline recognition dispute as formal non-recognition with practical dealings. | The Liquidation, the Valve-Runners, the Shift-Bell Rising and the lodges |
| E11 | Confirm Ælfwyn of Threeways for the Registrar of Vane. Leave Eadburh Bocland as Leofric's daughter and successor at Thingstead. | The source of the Vane Register and the northern succession entries |
| E12 | Retain the distinction between the Orbe-Vigil's Year 0 observations and its Year 3 charter. Retain the Archmagistra's Year 29 election before the Proving. | The chronology of the schools, both the Year 29 succession account and the Year 30 challenge |
| E13 | Decide whether any account may specify effects allegedly caused by the Year 7 reprisal. The Night article gives the competing evidence and leaves those effects unresolved pending a decision. | Night of Hook Words, name law, relations with Kwind-09 |
| E14 | Decide whether a later entry may describe the city's response after Year 12. The earlier draft attached a ward-by-ward casualty count, a reconstruction account and an anniversary to the disaster. Those proposals are withheld while the public-record-only rule applies. | The Fall on the Capital and any future account of recovery |

## F. The Knight's Harrow (added 21 November 2026)

The creator asked for an encyclopedia article on the brutal Gambit of the Knight's Harrow lesson, with the game
playable from the article. `shared-knights-harrow` tells that game, move for move, as a contest at Vane. It is a
working proposal like every other article.

| # | Proposal for review | What the answer affects |
| --- | --- | --- |
| F1 | **The Lantern Fee claim of Year 28**, Solforiz against Korvenia, a Muster conflict over the doubled lantern fee, drawn by the board on the 108th move and so left unsettled; the fee still stands in Year 33 | `shared-knights-harrow`, and one sentence each in `shared-great-judgments`, `korv-jeu-des-rois-morts` and `solf-qimar-al-malik` |
| F2 | **The game as an in-world contest**: Ruqaya of House Dhuraym, the queen's-side Dune Reaver, takes fifteen; eight Ash Legionnaires raised, all as Reavers; the Ash Matriarch, both Oracles and both Bastions given to the Mute King; the Mute King's bearer as a masque-scribe with the Second Lantern's persona | The same article. The moves are the lesson's game and are checked against it by `shared/chronicles/encyclopedia-replays.test.ts` |
| F3 | **The names**: the Knight's Harrow (the galleries), the Long Ride (the road-born), *la Chandelle Seule* (Korvenia), and the Korvenian office left unclosed on a draw | The same article |
| F4 | **The interface wording** of the control: "Watch the Gambit", its hint "All 108 moves, played on the board", and the Quest native reader's two notices (`ENCYCLOPEDIA_COPY.watch*` in `shared/chronicles/encyclopedia/interface.ts`) | The desktop reader, the projected reader and the Quest panel |
| F5 | **The library's entrance wording**: "Go straight in" under the doors (`ENCYCLOPEDIA_COPY.enterAtOnce`); the lintel reuses the approved name | The entrance on desktop and in the headset |
