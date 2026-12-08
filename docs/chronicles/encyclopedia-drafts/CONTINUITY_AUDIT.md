# Contradiction and continuity audit

What disagrees with what, and what the drafts did about it. Three layers are audited: the
established sources against each other (section 1), the repository's unapproved material against
the established sources (section 2), and the drafts against themselves (section 3).

The rule throughout: an apparent conflict is investigated, and where the sources can both be true
the drafts say how. Where they cannot, the drafts keep both as a named in-world dispute and the
question goes to `APPROVAL_QUEUE.md`. Nothing is settled by invention.

## 1. Established sources against each other

### 1.1 When the First-Born came (C1, C2)

| Source | Says |
| --- | --- |
| Approved record `aethelgard` | "beasts as old as the mountains" |
| Opening film | "Long before the fortresses, the First-Born haunted these lands. Whole settlements vanished beneath their wings. Then one Great House proclaimed it could master them." |
| Atlas, Year 0 | "awakening ancient First-Born" |
| Atlas, Old Aethel timeline | Years 0–2 "The First-Born awaken"; Years 3–12 marrow-grafting |
| Atlas, High Drakonic timeline | Before 0: "fragmentary sky-calls associated with the First-Born are preserved by rookery seers" |

**Finding.** No real conflict. All five statements hold if the beasts are ancient, were dormant or
rare through the old order (seers kept only fragments of their calls), and woke at the Fall. The
film's "Then" is read as following the awakening, which puts the proclamation in the years the
Atlas gives for the first bonds.

**Treatment.** `aeth-first-born` gives the long sleep and the waking as the common account and
keeps *why* they slept as a dispute. `aeth-proclamation-of-the-crags` dates the proclamation to
Year 3. House Sorn's older "wardenship of the crags" is kept separate from its later claim of
mastery. Queue item C4.

### 1.2 Archduke or Grand Duke (C3)

The approved record has a "Veiled Archduke" ruling a "Grand Duchy"; the army roster has a
"Sovereign Grand Duke". The Atlas's canon desk has already ruled: *L'Archiduc Voilé* is the
inherited court title and *Grand-Duc Voilé* the domestic constitutional rendering.

**Treatment.** Followed as ruled. The drafts add an occasion for the second title: the province
proclaims itself a Grand Duchy in Year 3 (proposed).

### 1.3 What "09" is (C4)

| Source | Says |
| --- | --- |
| Approved record `kwind-09` | 'The "09" is Foundry Sector 09, now sealed behind Aether fog.' |
| Atlas, Year 0 | "isolating the ninth imperial foundry behind fog of raw Aether" |
| Atlas, language ecology | "it is the imperial Foundry Sector 09 that survived sealed behind blast doors. The Board keeps the suffix to declare continuity of legal property rights" |
| Atlas, volume heading | "Foundry District 09" |

**Finding.** A real ambiguity. Either the living city *is* the sector that survived (sealed in with
its people), or the sector is a closed part of the city that the city is named for. "Behind blast
doors" favours the first; "now sealed behind Aether fog" favours the second.

**Treatment.** Not resolved. `kwind-foundry-sector-09` sets out both readings as rival
interpretations of the Board's own wording, and `kwind-seat-nine` builds an institution (an empty
seat voting NULL) that works under either. Queue item C5.

### 1.4 What a capture costs (C5)

| Source | Shows |
| --- | --- |
| Approved record `why-representatives` | "sixteen living representatives" |
| Opening film and battle scenes | Death on the board; "Mate. The king is dead." |
| Atlas | Pawns "scheduled for sacrifice"; a pawn "may be a person, a bound beast, a neural worker, a fuel ration or an occult effigy" |
| My Legacy copy (unapproved) | Classic: the taken "lays down arms and leaves the board unharmed". Muster: the taken are held captive until a later victory, or come home wounded |

**Finding.** The sources describe different occasions, and the difference is itself a fact about the
world: the nations do not mean the same thing by sacrifice (the Atlas lists it as a translation
hazard).

**Treatment.** `shared-what-the-board-is-owed` proposes three grades of stakes. The lower two take
the My Legacy outcomes. For the highest, the four nations' statements stand side by side and no
article says what becomes of the taken. Queue item C6.

### 1.5 The throne and who sits on it (C6)

| Source | Says |
| --- | --- |
| Approved record | "Seven Great Houses share a Blood-Throne" |
| Prologue summary (public) | "how the Seven took its throne" |
| Prologue, Year 12 | A lord "held the High Seat" and is addressed as king |
| Atlas | "King-upon-the-Cinder: ceremonial monarch designation" |
| Opening film, Year 33 | "Each claims the throne." |

**Finding.** Compatible if the throne is held in common and one presiding seat goes with a
ceremonial royal style. Who has presided since Year 12 is nowhere stated.

**Treatment.** Proposed: the High Seat has stood empty since Year 12 and the houses chair the Moot
in turn. This is the reading that needs no new ruler to be invented, and it makes "each claims the
throne" a constitutional crisis rather than a figure of speech. Queue item B5.

### 1.6 The histories of Year 12 (C7)

The public summary of the prologue calls Year 12 a coup; its narration says what "the histories"
recorded. The drafts are an in-world reference, so they give the histories' account and nothing
else. Six articles and one source carry `spoiler: adjacent` so that the creator can read each line.
Queue items A3 and A4.

### 1.7 Where Vane is (C8)

The approved record puts Vane "on the borders where the four powers meet"; the Atlas says it is
"not an asserted geographic center"; Chronicles decision D9 forbids marking the centre of the map.

**Treatment.** No article places Vane more exactly than the approved sentence. `shared-vane`
describes the precinct from inside.

### 1.8 Two years that carry two events

Year 12 holds both the end of the Scavenger Wars (approved) and the fall of the High Seat
(prologue). Year 19 holds the Concord (approved). The films date nothing else.

**Treatment.** The drafts date the film's undated "accusations, executions, reprisals" to Years 13–18,
between the two anchors. The twenty-one years between Year 12 and Year 33 agree with the prologue's
own count.

## 2. Unapproved repository material against the established sources

| Item | Finding | Treatment |
| --- | --- | --- |
| `houses.ts`: Stanhyrst is an "allied Great House" | Confirmed by the prologue (a lord of Stanhyrst held the High Seat) | Used |
| `houses.ts`: Hildmere is a "rival house" with a garrison at a ford | Never called Great. The film's seven charges include "the frontiers", which a careless reading would give to Hildmere | Hildmere is a banner house; a new Great House (Wardric) holds the frontiers. Queue C8 |
| `houses.ts` rival pairings (a Solforiz banner's rival is Hildmere of Aethelgard, and so on) | Game pairing, not geography: Hildmere's ford lies in the northern marches, far from Solforiz | The drafts do not build a border between them. A Muster rivalry needs none |
| `houses.ts`: Kwind-09 combines are styled "House" | The approved record speaks of the Board and never of houses | Articles say "combine" in prose and note that Muster rolls enter them as houses |
| `nations.ts`: "Capitals stay unnamed" | Agrees with `ARCHITECTURE.md` §7 | Kept everywhere |
| `nations.ts` epithets ("Every Seat Under Contract", "Walls of Sulfur and Stone") | Placeholders | Echoed as phrases, never quoted as approved |
| `neighbour-houses.ts`: Ealdholt has a church with towers; pilgrims go to the Barrow-stones; Stanhyrst keeps "the Old Fire" | Nothing established names Aethelgard's religion | One church is proposed that grew from barrow-rites and keeps the Old Fire, so both details belong to one faith |
| My Legacy copy: "National Muster" | The prologue uses the same phrase | Used for Aethelgard; other nations' musters are described separately |
| Atlas: "the capital" where the engine exploded | Each nation also has "the capital" | "The old capital" for the first, with no location; never identified with a present capital. Queue C1 |
| Atlas: "A.I." after the year | Not expanded anywhere | `shared-reckoning-the-years` reports the abbreviation and does not expand it as fact |
| Atlas: Solforiz has both volcano imagery on the map and a "sulfur pan" | Compatible | The Furnace Range and the pan are separate regions |
| README: Korvenia's summon is a "shadow army", Kwind-09's an "undead army" | Game effects with no stated in-world meaning | Not used |

## 3. The drafts against themselves

The pass covered all 233 draft files and 619 structured timeline spans. A separate comparison found
1,869 references written as years or BF dates. Of those, 196 named-event and date pairings were close
enough for a direct comparison with the hand-written chronology. The nine unmatched pairings
described events in another year, such as the Year 18 preparations for the Year 19 Board-Peace,
or placed more than one event and date in one sentence. The four anchors retain their approved
dates and the order of events within Year 12 remains outside the public account.

### Cross-batch comparisons

| Material compared | Finding |
| --- | --- |
| Korvenian overview, Carillon, Circuit Roll and Schools | The Widow stood on the Fifth Degree. The interruption reached the Fifth and Sixth for two hours and forty minutes. About two thousand hearths were affected. Four hundred hearths is an average extension per new bell, and about six hundred of the Widow's hearths remained dry after redistribution. The current roll measures coverage, a different quantity. Prices in the relevant accounts use sonnants, with twenty-four deniers to the sonnant. The Archmagistra of Year 29 was confirmed before the ducal succession. The observatory began the eclipse work in Year 0 and took its later name under the Year 3 charter. |
| Aethelgard institutional counts | The Moot hall has seven doors and benches. The Tafel-Roll of domestic suits is at Thingstead with the Stone Rolls, distinct from the inter-power Vane Register. The eleven thousand spears are a paper levy. The nine hundred frost-wards are paid garrisons outside that levy. The forty-one and fifty-three bonded pairs come from separate counts in Year 33. The forty-one roosts in the Year 20 extract and the yearly shard request are separate claims. The right of a bonded lord to be heard is distinct from the right to veto a measure. |
| Kwind-09 | The pressure cut on Plate One lasted nine days in Year 31 and brought the Lathe-Hour Wind. The nineteen-hour Long Stop concerned lifts. The first dimming and the crew of nineteen, eleven of whom the lodge later found on the Tailings, belong to Year 30. The Year 22 rising and Year 23 amendments are distinct. The amendments imposed a deadline on unresolved shift deaths. The dealings with stewards did not grant formal recognition to their lodges. |
| Vespreuil, Raven Battle, Iron-Thrall and Thin Year | Vespreuil's timing remains disputed. Its two escorting batteries and the absence of cuirassiers describe different aspects of the escort. The Raven Battle's cylinder allows both readings of the failed water. Wintergap's four hundred and thirty-eight are a fort's figures. The other march and host counts cover broader groups. Northern accounts of the doubled barley due and Kwind's NULL loss entries count different things. The dry and wet Well Ledgers preserve the same forty-three families and seven seasons of carriage. |
| Map and accounts | Aethelgard is east of the River of Dead Kings and Korvenia west. Corvaille's black river joins it downstream. A sealed measure on the Vane fuel tariff is a standard assay-sealed Solforiz cask. The fuel quantities remain as drafted. |
| Identity and protected record | The Registrar at Vane is now Ælfwyn of Threeways. Eadburh Bocland remains Leofric's daughter. The seven adjacent files were read individually, and the public record was checked in the overview as well. The proposed Year 12 rebuilding concerns only later administrative practice. |
| Approved Korvenian record | The quotation already matched the actual approved body. The checker matched the first record body to an earlier exhibit id. Its search now begins at the record declaration. The approved source text and quotation were left verbatim. |

The other contributing checks were the cross-reference and term concordance, and inspection of the
conflicting clauses against their source articles. This was a whole-corpus consistency screen and a
targeted close reading. It was not a sentence-by-sentence second reading of 233 articles. The name
concordance includes provenance terms and recurring names and may include alternate forms or omit
single-use names. The private verifier was unavailable.

### Article changes

| Article | Change |
| --- | --- |
| [aeth-blood-law](aethelgard/aeth-blood-law.md) | Used the brief’s full Year 12 public record in a single form. Kept prior tenure information separate. Removed the unsupported inference about why later heads did not propose reform. Kept civil procedure distinct from an explanation for a board rule. Avoided assigning an origin date to disputed piece-right. Placed the cross-reference after the exact public record. |
| [aeth-capital](aethelgard/aeth-capital.md) | Removed editorial self-reference while preserving the in-world claim. |
| [aeth-cyning-slieht](aethelgard/aeth-cyning-slieht.md) | Removed editorial self-reference and kept eligibility separate from board rules. Kept rival documentary readings without implying an origin for a rule of the board. Removed editorial self-reference. |
| [aeth-daily-life](aethelgard/aeth-daily-life.md) | Removed editorial self-reference while preserving the in-world claim. |
| [aeth-fall-on-the-capital](aethelgard/aeth-fall-on-the-capital.md) | Removed detail beyond the exact Year 12 record and the outcome of the vote. |
| [aeth-first-born](aethelgard/aeth-first-born.md) | Cut the unsupported suggestion that the engine governed the beasts’ sleep. Adjusted the count after cutting the protective inference. |
| [aeth-high-seat](aethelgard/aeth-high-seat.md) | Used the brief’s full Year 12 public record in a single form. Kept prior tenure information separate. Removed self-reference from the source discussion. Used the Moot’s name for the sitting that chose Oswyn. Placed the cross-reference after the exact public record. |
| [aeth-house-bocland](aethelgard/aeth-house-bocland.md) | Separated custody of the domestic suit register from the High Seat’s appellate jurisdiction. |
| [aeth-house-sorn](aethelgard/aeth-house-sorn.md) | Matched the procedure in the Moot and Vaer-Kin accounts. Wing-right requires a hearing and confers no exclusive speech or veto. Used the brief’s full Year 12 public record in a single form. Kept prior tenure information separate. Used the public distinction between the house’s claim and observed rider service. Placed the cross-reference after the exact public record. |
| [aeth-house-stanhyrst](aethelgard/aeth-house-stanhyrst.md) | Used the brief’s full Year 12 public record in a single form. Kept prior tenure information separate. Removed suggestive wording near the protected record. Limited the succession summary to the entry of Godric. Placed the cross-reference after the exact public record. |
| [aeth-languages](aethelgard/aeth-languages.md) | Removed editorial self-reference while preserving the in-world claim. |
| [aeth-marrow-binding](aethelgard/aeth-marrow-binding.md) | Removed editorial self-reference while preserving the in-world claim. |
| [aeth-moot-of-seven](aethelgard/aeth-moot-of-seven.md) | Matched the scope of wing-right to the account of the Vaer-Kin. |
| [aeth-national-muster](aethelgard/aeth-national-muster.md) | Removed editorial self-reference while preserving the in-world claim. |
| [aeth-overview](aethelgard/aeth-overview.md) | Used the brief’s full Year 12 public record in a single form. Kept prior tenure information separate. Removed editorial self-reference while preserving the in-world claim. Placed the cross-reference after the exact public record. |
| [aeth-reprisals](aethelgard/aeth-reprisals.md) | Connected the preparatory parley to the dated Year 19 Board-Peace without moving either event. Used the name and dates from Ladwyn’s account. |
| [aeth-seven-claims](aethelgard/aeth-seven-claims.md) | Kept Ladwyn’s Year 33 case distinct from the unsuccessful Year 26 plan. |
| [aeth-vaer-kin](aethelgard/aeth-vaer-kin.md) | Distinguished a required hearing from precedence on every war question. |
| [korv-army](korvenia/korv-army.md) | Removed a verbatim line uncorroborated by the draft describing the court chronicle. |
| [korv-battery](korvenia/korv-battery.md) | Removed editorial self-reference while preserving the in-world claim. |
| [korv-concoction](korvenia/korv-concoction.md) | Distinguished Year 2 refounding from the work of the earlier colleges. |
| [korv-eclipse](korvenia/korv-eclipse.md) | Removed editorial self-reference while preserving the in-world claim. |
| [korv-eclipse-explanations](korvenia/korv-eclipse-explanations.md) | Removed editorial self-reference while preserving the in-world claim. Used the in-world name for observatory records. Removed extra spacing left by the self-reference edit. |
| [korv-four-schools](korvenia/korv-four-schools.md) | Distinguished the observatory’s first eclipse work from the Year 3 charter. |
| [korv-house-vaudrenne](korvenia/korv-house-vaudrenne.md) | Removed editorial self-reference and retained the source’s interest. Distinguished the failed Year 30 challenge from the election of the Level Eye in Year 29. |
| [korv-languages](korvenia/korv-languages.md) | Used the legal term for unauthorised use of a name. Removed editorial self-reference while preserving the in-world claim. |
| [korv-night-of-hook-words](korvenia/korv-night-of-hook-words.md) | Kept the details of the ferryman’s record as a payment record. |
| [korv-orbe-vigil](korvenia/korv-orbe-vigil.md) | Removed editorial self-reference while preserving the in-world claim. |
| [korv-overview](korvenia/korv-overview.md) | Distinguished the site of the Widow from the districts affected and used the Carillon’s time and count. Removed editorial self-reference. Identified the four-hundred-hearth average as the chancery’s measure of extensions, distinct from the Circuit Roll’s current wards. |
| [korv-red-hands](korvenia/korv-red-hands.md) | Removed editorial self-reference while preserving the in-world claim. |
| [korv-red-hour-riots](korvenia/korv-red-hour-riots.md) | Matched the post-riot change of office and preserved the disagreement recorded by the schools. |
| [korv-the-veiling](korvenia/korv-the-veiling.md) | Retained the audience and subsequent edict without presenting a forbidden diagnosis. |
| [korv-true-names](korvenia/korv-true-names.md) | Kept the recorded practice without specifying an occult effect. Kept the name-sealing practice without writing the forbidden effect. Kept the linguistic and legal rules without explaining the alleged effect. Removed a catalogue of alleged effects. |
| [korv-veiled-archduke](korvenia/korv-veiled-archduke.md) | Kept the court’s position without explaining the forbidden effect. Removed editorial self-reference while preserving the in-world claim. |
| [korv-veiled-succession](korvenia/korv-veiled-succession.md) | Aligned the Year 29 Proving with the Archmagistra list. The Level Eye was in office by the time of the ducal succession. |
| [kwind-a-sump-shift](kwind-09/kwind-a-sump-shift.md) | Removed editorial self-reference while preserving the in-world claim. |
| [kwind-board-whispers](kwind-09/kwind-board-whispers.md) | Removed editorial self-reference while preserving the in-world claim. |
| [kwind-charter-holders](kwind-09/kwind-charter-holders.md) | Removed editorial self-reference while preserving the in-world claim. |
| [kwind-coilkin-lodges](kwind-09/kwind-coilkin-lodges.md) | Aligned the status of the lodges with the written and unwritten terms of the Accords. |
| [kwind-field-assets](kwind-09/kwind-field-assets.md) | Removed editorial self-reference while preserving the in-world claim. |
| [kwind-foundry-sector-09](kwind-09/kwind-foundry-sector-09.md) | Removed editorial self-reference while preserving the in-world claim. Used an in-world description for the undisputed statement. Kept rival viewpoints about the seal and title claim without speculating about what lies beyond the doors. Cut possible contents or causes beyond the sealed boundary. Matched the remaining claims to the record. |
| [kwind-hiss-saints](kwind-09/kwind-hiss-saints.md) | Removed editorial self-reference while preserving the in-world claim. |
| [kwind-k-gambit-09](kwind-09/kwind-k-gambit-09.md) | Removed the categorical sovereign outcome. Kept the Board’s accounting term and the unresolved question. Withheld the unverified rule about cancelling a whole balance at lock. |
| [kwind-kuro-steam](kwind-09/kwind-kuro-steam.md) | Aligned the Korvenian weir holdings with the western bank of the River of Dead Kings. Attributed a fuel-grade observation and removed the implication that proximity itself explains a change. |
| [kwind-languages](kwind-09/kwind-languages.md) | Removed editorial self-reference while preserving the in-world claim. |
| [kwind-ledger-ghosts](kwind-09/kwind-ledger-ghosts.md) | Removed editorial self-reference while preserving the in-world claim. |
| [kwind-lift-law](kwind-09/kwind-lift-law.md) | Used the ordinary term for a guest and avoided the reserved role. |
| [kwind-overview](kwind-09/kwind-overview.md) | Removed editorial self-reference while preserving the in-world claim. |
| [kwind-shard-research](kwind-09/kwind-shard-research.md) | Kept disagreement about measured drift without offering a mechanism for shard failure. Retained practical shard-cell use and left the origin of the changed signal unexplained. Distinguished the legal status entered by the Office from the equipment used to keep the ledger. |
| [kwind-shift-bell-rising](kwind-09/kwind-shift-bell-rising.md) | Distinguished the subsequent clearing of altars recorded in the Sump from the fifth-day seizure of bell-houses. |
| [kwind-the-stack](kwind-09/kwind-the-stack.md) | Attributed the counts to the Office that issues them. Clarified who could not verify the Board’s numbers. |
| [kwind-valve-runners](kwind-09/kwind-valve-runners.md) | Reconciled the foundry runners’ original work with the re-engagement of the gate companies. |
| [shared-audit-of-vespers](shared/shared-audit-of-vespers.md) | Removed the assertion of a prohibited effect and the self-reference. Distinguished the reprisal and the disputed accounts of its effects. Distinguished a shipping handle from a true name. Labelled the allegation and retained uncertainty about the evidence. |
| [shared-claim-muster-judgment](shared/shared-claim-muster-judgment.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-coin-chit-memory](shared/shared-coin-chit-memory.md) | Aligned the Vane tariff, trade and judgments with Solforiz’s sealed standard cask. No figures were converted. |
| [shared-crown-shards](shared/shared-crown-shards.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-crownfall](shared/shared-crownfall.md) | Distinguished the seat of the old order from the later capitals without locating it. Removed editorial self-reference while preserving the in-world claim. |
| [shared-espionage](shared/shared-espionage.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-generation-without-the-old-order](shared/shared-generation-without-the-old-order.md) | Removed claims about the Sovereign’s identity and whether the old capital existed. Removed the causal suggestion about the engine and the lost sea. |
| [shared-great-judgments](shared/shared-great-judgments.md) | Identified the fuel unit used in the pledge. Used cask consistently in the arrears entry. |
| [shared-high-sovereign](shared/shared-high-sovereign.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-how-history-is-written](shared/shared-how-history-is-written.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-iron-thrall-campaigns](shared/shared-iron-thrall-campaigns.md) | Kept the Year 8 doubling of the barley due and the Board’s NULL losses as distinct records. |
| [shared-kings-gambit](shared/shared-kings-gambit.md) | Removed speculative explanations of the pawn rule. Removed speculative explanations of the king rule. |
| [shared-middle-ridge](shared/shared-middle-ridge.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-old-order](shared/shared-old-order.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-older-than-the-crown](shared/shared-older-than-the-crown.md) | Distinguished evidence for continuous use from evidence for construction, keeping the dates of the oldest works open. |
| [shared-raid-on-vespreuil](shared/shared-raid-on-vespreuil.md) | Kept the northern and western timings distinct rather than deriving the onset of the raid from the missing bell. Preserved the stated dawn and fourteenth-hour traditions with their evidential limits. Removed editorial self-reference. |
| [shared-reckoning-the-years](shared/shared-reckoning-the-years.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-roads-and-trade](shared/shared-roads-and-trade.md) | Used the same standard cask as the Vane tariff and Solforiz refinery accounts. |
| [shared-scavenger-wars](shared/shared-scavenger-wars.md) | Kept the Year 7 event and removed the prohibited assertion. |
| [shared-sovereign-crown](shared/shared-sovereign-crown.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-the-cinders](shared/shared-the-cinders.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-unsealed-ages](shared/shared-unsealed-ages.md) | Removed editorial self-reference while preserving the in-world claim. |
| [shared-unstable-shards](shared/shared-unstable-shards.md) | Removed the suggestion that separating the fragments causes failure. Removed editorial self-reference while preserving the in-world claim. |
| [shared-what-the-board-is-owed](shared/shared-what-the-board-is-owed.md) | Removed the implication that the closed hearings had an identifiable physical aftermath. Kept the Board’s description of an account without settling the corresponding stakes. Removed editorial self-reference while preserving the in-world claim. Attributed the provisional tally rather than granting it four-power assent. Attributed the proposed closed-hearing count to the Register. The highest stakes remain unanswered. |
| [shared-when-judgment-fails](shared/shared-when-judgment-fails.md) | Removed the attribution of words from the opening to the court chronicle. Removed editorial self-reference while preserving the in-world claim. |
| [solf-admiral-caliph](solforiz/solf-admiral-caliph.md) | Removed editorial self-reference while preserving the in-world claim. |
| [solf-capital](solforiz/solf-capital.md) | Removed editorial self-reference while preserving the in-world claim. |
| [solf-daily-life](solforiz/solf-daily-life.md) | Removed editorial self-reference while preserving the in-world claim. |
| [solf-house-dhuraym](solforiz/solf-house-dhuraym.md) | Removed editorial self-reference while preserving the in-world claim. |
| [solf-overview](solforiz/solf-overview.md) | Removed editorial self-reference while preserving the in-world claim. |
| [solf-siegecraft](solforiz/solf-siegecraft.md) | Removed editorial self-reference while preserving the in-world claim. |
| [src-seven-that-remained](sources/src-seven-that-remained.md) | Used the brief’s full Year 12 public record in a single form. Kept prior tenure information separate. Placed the cross-reference after the exact public record. |
| [src-vane-register](sources/src-vane-register.md) | Named the Registrar Ælfwyn of Threeways to distinguish her from Leofric’s daughter, Eadburh Bocland. |

### Open review lines

The line below is retained as attributed testimony and flagged for a creator decision under
[E1 in the approval queue](APPROVAL_QUEUE.md#e-decisions-raised-by-the-drafted-accounts).

> Two were judged, in Years 23 and 30, and in both the galleries were closed by agreement of the parties, so that the floor was seen only by the Arbiter, the heralds, the clerks and the two sides.

[The sovereign claim](shared/shared-what-the-board-is-owed.md) proposes the hearings without describing
what happened to the representatives. The identity of the parties, the stakes at that grade and
the physical outcomes remain unconfirmed.

The following line is retained as a claim by Sorn about a later cost increase.

> Sorn's stated ground was that peace had brought the beasts home, where they must be fed.

[The wyrm-geld](aethelgard/aeth-wyrm-geld.md) dates this claim to Year 13. It concerns the levy and
makes no inference about the Year 12 disaster. It remains open for review beside the other houses'
objection that no one outside Sorn has counted the beasts.

The creator's private content verifier has not been run. Its output and a creator reading of the
seven adjacent entries are outstanding.

### Independent review of the library branch

The history anchors stand. The two counts of bonded pairs are attributed to their different records. The pending geld increase stays pending. The Korvenian opening and revised tithe rates are dated separately. The Solforiz escort shortage follows the thirty-eight removals recorded in the trial account. In Kwind-09, ordinary casting confirmation cannot supply a seventh charter assent. The six major wars in the Vane classification allow smaller operations within and between them.

The public introduction to Aethelgard no longer repeats the gated account. The gated fall entry gives the public account and later institutional consequences already described in the High Seat and Reprisals entries. The hypothetical casualty roll, repair accounts and anniversary are withheld under E14. Oswyn's biography leaves the provisions of the reform unspecified. The Hook Words entry withholds unsupported physical details while keeping the Edict of Answer and the dispute over attribution. See the [independent review](../INDEPENDENT_REVIEW.md) for the article and engineering results.
