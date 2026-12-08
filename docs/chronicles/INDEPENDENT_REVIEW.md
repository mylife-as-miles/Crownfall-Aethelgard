# Independent review of The Chronicles Library

Reviewed the reader merged in PR #25 and the creator's decisions in draft PR #26. The review branch starts at PR #26's `9637a179`. The approved Chronicles records, the original Atlas layout and the creator's decision to use the watched Prologue were preserved.

The draft corpus contains 233 articles and 274,920 words. The archive graph has 5,207 edges and every draft has at least one inbound reference. The editorial review compared the four national introductions with their institutional and event articles, examined the shared war and truce histories, and read the passages closest to the public account of Year 12 in all seven gated files. Automated checks covered every draft. The full corpus still needs a second line edit.

## The four powers

| Power | How the past explains the present | Weakness remaining |
| --- | --- | --- |
| **Aethelgard** | Sorn can raise the price of protection because it controls the rookeries. Stanhyrst can break a muster by withholding grain. Bocland controls the Rolls that grant standing. The debt disputes of the Reprisals explain why the seven seals outlasted the fighting and why an appeal now waits for the Moot. The Barrow Church and the ban-sangers give different standing to people left outside the Rolls. | Several gauntlets of dates, tolls and seals repeat across house entries. Read the families and service obligations across more than one house before settling the proposed charges and affiliations. |
| **Korvenia** | A ward needs bells, trained staff and repair money. The memory tithe can be paid in coin by some households. That difference gives a lender paid in pledged memories an interest in how a ward sets its rate. The Cracked Hour and the contest over replacement bells give the Conclave's dispute concrete stakes. Court personae and speech conventions determine who can give an account under their own name. | Chancery, school and household sources need a more even share of the story. The effects alleged at Hook Words required an editorial decision before the account could speak for all of them. |
| **Solforiz** | The old sea still supplies the fleet's vocabulary. The loss of water made the Trust, the Matriarchs' ration seals and the Imams' authority over crews politically consequential. Fuel pledges cross borders. The Fifth-Second trials cost the fleet trained navigators, and the Lean Burn makes the terms of foreign fuel credit matter at home. | The debts explain the pressure at the top of the state better than the costs in a yard or aboard a laid-up rig. Concession and population estimates need a common accounting of which water and fuel can actually be moved. |
| **Kwind-09** | The Board retains the predecessor's property claims. Lift access and pressure charges decide what a household can earn and where it can live. The Sump lodges have enough influence to bargain despite their uncertain legal standing. Official grammar, in which a recorded negative differs from NULL, has practical consequences for the living and the bereaved. The hiss-saints show belief outside the Board's forms. | The precise scale of the Stack invites questions about lifts, food, air and the size of the night shift. Those figures still depend on the proposed headcount and should remain attributed to the Audit Office. |

The best links between kingdoms follow supply. A mission that can buy a rig can still be denied water or fuel. A claim lodged at Vane can still accumulate escort costs while the clerk's clock is stopped. Distinct source interests help explain competing versions of Vespreuil and the Raven Battle. Those disputes were retained. The account of the Scavenger Wars now specifies the counting convention behind its six major campaigns. Earlier raids and smaller coalitions fit inside that account without being recast as new national wars.

## Changes made

- **Aethelgard.** Removed a duplicate of the gated public account from the national introduction. Distinguished the two counts of bonded pairs and the geld increase still awaiting a vote. Reduced *The Fall on the Capital* to the public event and documented consequences of the vacant office. Withheld the proposed deaths by ward, compensation, rebuilding and anniversary. Removed a gloss on the contents of the reform from Oswyn's biography. The other five gated files were checked around their accounts of Year 12, succession and aftermath. Creator review of the complete set remains open under A3.
- **Korvenia.** Matched the opening tithe of twelve sonnants to the later thirty-sonnant rate and explained access to commutation through the ward system. Kept the unanswered question of attribution at Hook Words. Withheld the proposed catalogue of effects and casualties under E13. The later Edict of Answer remains a working proposal.
- **Solforiz and Kwind-09.** Distinguished the four-second window from guild speech and matched the removal of thirty-eight navigators to the trial article. Separated the Kwind chair's ordinary casting confirmation from the charter threshold. The introductions now connect those rules to escorts, pledges, pressure service and wages.
- **Shared history.** Distinguished major campaigns from raids, checked the limits of the Raven and river operations against their supply accounts, and made the Vane Walkout's effect on claims and costs explicit.

Nine articles were edited. Dates of the four approved anchors remain as published. The generated search, text, link and chronology files were rebuilt from their source documents. The detailed decisions are recorded in the [continuity log](encyclopedia-drafts/CONTINUITY_AUDIT.md) and [approval queue](encyclopedia-drafts/APPROVAL_QUEUE.md).

## Engineering review

- **Search.** Frequent body words previously erased title weight. Very broad prefixes also missed terms beyond an arbitrary cutoff. Title weight now survives, and excerpts use offsets in the original spelling. A blank search leaves the body chunks unloaded. A failed full search leaves title, heading and summary search usable and reports the fallback on desktop.
- **Links and gating.** Year 12 stays out of public summaries, search, chronology and saved notebook counts. Approved-only search leaves both gated modules unloaded. After the Prologue, public articles that refer to the gated books gain Related links. Inline wording retains its published form. This is a progression gate in a client build. Both bundles still carry the gated files.
- **Reading.** Quest's native pages obey their character budget even after folding accents and ligatures. A mark follows an exact unique quotation on the native panel, including across two pages in the same section. A shortened or repeated match stays detached. The projected reader now reaches the physical bottom on its final turn. Search announces a compact status to assistive technology.
- **Storage.** An update reads the latest shared record before applying its change. The desktop's delayed write carries only the changed article positions, so it can preserve another view's newer marks and bookmarks. The last in-memory record remains usable if storage fails. Simultaneous writes from separate processes still lack a transaction. The reader's Back and Forward are in-app history. Independent article URLs and cross-device bookmarks are outside the current implementation.
- **Loading and compatibility.** Shelf text stays split into lazy chunks. Search builds an index per visible catalogue after the first query. The native Quest panel uses shared catalogue and library contracts, while the projected reader uses the desktop component. Notes and export are available on desktop. The native panel retains its text-atlas spellings and fixed controls. Actual legibility, focus and comfort in a headset need device verification.

## Acceptance scores

Scores are editorial judgments. Automated coverage is evidence for specific behavior.

| Dimension | Score | Evidence and most important remaining weakness |
| --- | ---: | --- |
| Lore depth | 8.5/10 | The record connects government, belief, provisioning and home life in all four powers. Korvenian ward families and Solforiz yard workers have less sustained coverage than their institutions. |
| Historical consistency | 8.5/10 | Corrected incompatible tithe, levy, trial, vote and campaign summaries without changing the anchors. Implied dates and one-off names across the remaining drafts need a second reader. |
| Political sophistication | 9/10 | Each power has distinct vetoes and competing sources of authority. Control of transport, names, air, fuel and legal standing explains political leverage without reducing it to virtue or vice. |
| Originality | 8.5/10 | The economics of recorded identity, held pressure and bonded protection give familiar fantasy forms distinct rules. Occasional reliance on a closed council or a withheld book as the main source of mystery flattens the differences. |
| Writing quality | 8/10 | Nine entries now carry more precise causal and institutional language. Repeated institutional summaries and similar closing notes on sources still need an editorial pass. |
| Cross-referencing | 8.5/10 | Every draft has an inbound edge and tests cover source, backlink and visibility rules. Native page links still locate link captions in the rendered page text, so a link split across a page boundary can be harder to discover. |
| Desktop reading | 8.5/10 | The browser smoke tested live search, marking, save interleaving and visibility. The complete shell, browser history integration and screen-reader reading of complex passages were outside this run. |
| Quest reading | 7.5/10 | Native tests exercise reachability, paging and marks. The desktop projection was exercised in Chromium. Hand targeting, contrast and legibility in a physical headset have no independent evidence. |
| Performance and stability | 8/10 | Across 180 warm queries against 244 records in Node, median was about 2 ms and p95 about 5 ms. Import took about 95 ms and building the full index about 480 ms in that run. The first search still does significant main-thread work. Browser and headset timings may differ. |
| Canon and spoiler safety | 8.5/10 | Public prose and stored notebook counts now respect the gate, and tests exercise the locked and approved-only views. A2 needs the creator's private verifier, and A3 still needs creator sign-off. |

The review adds no proposed ruler, capital, border, highest-stakes outcome or explanation of a protected mystery. The major open decisions are the proposed Great House charges and High Seat settlement, the highest-grade judgments and Register totals, the scale of the Stack, the evidence admitted on Hook Words, and whether a future account may describe the city's response after Year 12.

## Verification

| Check | Result |
| --- | --- |
| Draft checker, graph and generated data | 233 drafts, 274,920 words, no checker problems, zero entries without an inbound link, generated files current |
| Shared Chronicles tests | 308 passed, including the original Atlas, hashed guards, search, storage, pagination and gate regressions |
| Quest Chronicles tests | 18 passed, including native page marks, both catalogue states and parity |
| Desktop and Quest TypeScript | Both passed |
| Production source compilation | Both Vite bundles compiled in memory. Only the two gated chunks in each bundle carried the sampled adjacent article identifier. Public asset packaging was outside this compilation. |
| Focused Chromium smoke | Real desktop reader component and its projected layout. Verified marking, tab interleaving, 20 turns to the last projected screen and back, full-text search, and gated search and notebook visibility before and after the Prologue state. No Quest emulator or device was involved. |
| Desktop and Quest sync | Chronicles passed, including the generated panel's 62 reader targets, the shared Atlas map and its controls, and the approved-only check. Repo-wide sync reached the unrelated Legacy environment texture manifest, which was absent in the sparse verification checkout. |

The complete game browser suite, the complete Quest test suite and packaging for headset execution were outside this verification. The private verifier was unavailable.
