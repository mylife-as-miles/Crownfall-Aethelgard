# Writer brief

The brief every article in these drafts was written to. Keep it for any article still to be written or revised.

The drafts are a deep fictional-history encyclopedia for Crownfall: Aethelgard, written in batches
(the 11th field of each manifest line). Writers produce Markdown files only.

## Read first (in this order)
1. `docs/chronicles/encyclopedia-drafts/README.md` — the article format. Follow it exactly.
2. `docs/chronicles/encyclopedia-drafts/_meta/WORLD_BIBLE.md` — names, dates, offices, outcomes.
   You may add detail inside your own subjects. You may NOT change anything it fixes, and you may not
   invent a second name for something it already names.
3. `docs/chronicles/encyclopedia-drafts/_meta/SOURCE_OF_TRUTH.md` — what is established,
   what is unanswered (section 5: never resolve these), what is protected (section 3).
4. `docs/chronicles/encyclopedia-drafts/_meta/manifest.psv` — all 233 articles. Your
   articles are the lines whose 11th field is your batch id. Use the other lines to choose `related`
   ids and wiki-links (any id in the manifest is a valid link target, even if not written yet).
5. Reference text:
   - `Crownfall_VR_The_Ash_and_Aether_Linguistic_Atlas.pdf` at the repository root, the creator's
     Linguistic Atlas (173 pages). Extract it with `pdftotext` into a scratch directory outside the
     repository. Read, for your kingdom: the charter and Interregnum pages (4–7), the volume's
     opening pages (history table, "Year-33 changes", language ecology, productive grammar), the
     Vesper-Cant codebook (Korvenia), the "Cultural & technical terms" block, the field texts and
     songs, and the translation hazards (pages 166–167). The general word lists add no setting facts.
     The Atlas contains words these drafts must not write (see the hard rules).
   - The public opening film's narration is summarised in `_meta/SOURCE_OF_TRUTH.md` under E3.
   - `shared/chronicles/content.ts` — the eleven approved records (quote verbatim only).
   - `shared/legacy/content/houses.ts` — existing placeholder houses (use their seats and temperaments).
   - `_meta/WRITER_REPORTS.md` — what the finished batches coined. Keep to it.

## What to write
For every manifest line in your batch, write one file:
`docs/chronicles/encyclopedia-drafts/<dir>/<id>.md`
where `<dir>` is `aethelgard`, `korvenia`, `solforiz`, `kwind-09`, `shared` (scope cross-kingdom) or
`sources` (ids starting `src-`). Front matter values for id, title, scope, collection, category,
subcategory, label and spoiler come from the manifest line unchanged. `canonStatus` is always
`working-proposal`. `timeline` is a JSON list on one line built from the manifest's from/to (add spans
if useful). `related`: 4 to 8 ids. `sourceIds`: the in-world sources (ids starting `src-`) the article
leans on. `provenance`: three one-line strings (established / unapproved / new) naming the register
rows (E1–E5, U1–U8) the article rests on and what it newly proposes.

Length: 650–1,000 words for an ordinary article; 1,100–1,500 for an `overview` hub; 300–500 for a source.

## Quality bar
This is a serious historical reference, the depth of a good national-history encyclopedia.
- Open with a lead that says what the thing is and why it matters. Then sections that fit the subject
  (do not use the same section headings in every article). End with a section on accounts and
  sources: which in-world sources tell it and where they disagree.
- Be concrete: dated events, named offices, procedures, quantities, prices, routes, what a decision
  cost and who paid. Show ordinary people (levies, sump-hands, pan-walkers, dry-lane families)
  inside articles about power.
- Each nation remembers shared events differently. Say who says what; mark single claims with the
  callouts `> **Recorded.**`, `> **Disputed.**`, `> **Testimony** (src-id).`, `> **Rumor.**`
- Say what the subject means for the other three powers where it does.
- You may coin minor people, places, offices, songs, laws and incidents inside your own articles. Keep
  each nation's naming style (see the Atlas ranges). List every proper noun you coin in your final
  report. Do not coin names for the things another batch owns (anything with its own manifest line):
  refer to those only as the bible describes them, and stay general about their details.
- Write plain, specific prose. No grand filler ("a testament to", "rich tapestry", "echoes through
  the ages"), no prophecy clichés, no rule-of-three flourishes, no rhetorical questions, no
  "it is worth noting". No em-dash-heavy style: prefer commas, colons and full stops.
- Unknown things stay unknown. Give rival opinions; never the answer.

## Hard rules (a checker enforces several)
1. Never name any capital ("the capital"; the High Sovereign's seat is "the old capital", location never
   given). Never name a High Sovereign. Never name the reigning Veiled Archduke, Ash-Caliph or
   Chairman-General of Year 33.
2. Never explain why the rules of the board are what they are, what the Sovereign Crown did, why it
   failed, what the eclipse lets in, or what is inside Foundry Sector 09. Report beliefs with a label.
3. Never mention the Wyrdmark, any curse on the realm, the dead returning, the visitor, the archive
   itself, or the game.
4. Aethelgard's Year 12 is the public record only: Lord Oswyn of Stanhyrst held the High Seat and
   proposed to reform the laws that called some blood lesser; six houses sealed the reform and House
   Sorn did not; the night before the vote the bells of the northern rookery rang and a First-Born
   fell on the capital; Oswyn died that night with his wife and infant son; the histories record a
   reckless lord and a rookery disaster. Add no doubt, hint, rumour of foul play, survivor, witness
   or motive. Do not speculate about it at all.
5. Forbidden letter-strings, anywhere in a file, including inside longer words and names:
   - the six-letter word for a person who plays a game (write "visitor", "contestant", "side");
   - the six-letter adjective meaning "subject to death", and every word containing it (so also not
     the words for "undying", "death rate", "fatally" that are built on it: write "deathless",
     "death toll", "fatal", "lethal", "human", "living");
   - the ten-letter noun meaning an imitation of reality run as a model;
   - the four-letter string c-a-e-l (it is the Atlas's High Korvenic word for sky and also a given
     name: never use that word or any name containing it);
   - the nine-letter place-name a-l-d-e-r-m-o-o-r;
   - the two-word epithet "h-o-l-l-o-w k-i-n-g" (say "the last High Sovereign").
6. Do not use any of these as house names (they are reserved for visitors' own banners): Vesperine,
   Sombrelune, Noirval, Aubrecourt, Lisandre, Morvanel, Ombrecoeur, Cendrevaux, Vauclerc, Ruqaimar,
   Ilkhazun, Tahrisan, Qumaridh, Sulmiraz, Khadunai, Basimur, Ghirahan, Azurqan, Hrothwyn, Eldbrand,
   Wulfmere, Osgrave, Cynewald, Haelstan, Arata-Kwok, Seto-Lam, Ishiro-Vance, Mak-Hollis, Tanabe-Lowe,
   Fung-Arden, Sora-Kessler, Ho-Merrick.
7. Dates: "Year 12" after the Crownfall, "310 BF" before it.
8. Write files only inside your own article paths. Do not run git. Do not edit the bible, the
   manifest, the README or any other file.

## When you have written everything
Run: `node docs/chronicles/encyclopedia-drafts/tools/check-drafts.mjs --only <BATCH>`
Fix every problem it lists for your files (ignore problems in files that are not yours) and re-run
until your batch is clean. Then reply with:
- articles written and total words (from the checker);
- every proper noun you coined, grouped by article id;
- anything in the bible that was missing, unclear or that you had to work around;
- any sentence you are unsure is safe under hard rules 1–4, quoted with its file.
