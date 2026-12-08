#!/usr/bin/env python3
"""Writes ../../lessons/PROVENANCE.md from ../../lessons/takes.json: how the lessons' narration was made and checked, the
characters used, and every line as said and as heard (the First Lesson's provenance.py, for the lessons)."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'lessons')
NAMES = {'en': 'English', 'es': 'Spanish', 'fr': 'French', 'zh-CN': 'Simplified Chinese', 'ja': 'Japanese', 'pcm': 'Nigerian Pidgin'}
LOCALES = ['en', 'es', 'fr', 'zh-CN', 'ja', 'pcm']
HEAD = """# The lessons' narration: provenance

Every file in this folder is George, the narrator of Crownfall's opening film, reading a step of a lesson
(`shared/lessons/lines.ts`, `<lesson>.<step>`, saved as `<locale>/<lesson>_<step>.mp3`). The game plays them from
`main game/src/lessons/narrator.ts` (desktop and the embedded desktop screens on Quest) and `main-game-vr/src/crownfall-system.ts`
(the Quest menu and village). `index.ts` lists every line that passed, by language.

## How they were made

- Voice: ElevenLabs premade voice **George**, id `JBFqnCBsd6RMkjVDRZzb`, model `eleven_v4`, the First Lesson's settings
  (stability 0.3, similarity boost 0.8, style 0.6, speaker boost on), requested as `mp3_44100_192`. No audio tags.
- Called only through the session's network proxy with the placeholder header `xi-api-key: dummy`; no key was read,
  printed or stored.
- Tool: `../tutorial/tools/make-voice.py --set lessons --budget 15000` (lines from `../tutorial/tools/lessons-json.ts`), in
  voicing order: Welcome and House Ealdholt in all six languages first, then Play setup, the match, Settings,
  Chronicles, Chapters, Showcase. The milestone-2 lessons (Mixed Reality, the hand menu, Online Duel) were left for
  later in that pass: their screens are on other branches.
- The job's cap was 15,000 characters, retakes included; the tool refuses any request that would pass it.
- Date: 20 November 2026.
- A second pass, the same day, under its own cap of 6,000 characters (retakes included; `--budget 20974`, the first
  pass's 14,974 plus 6,000): House Ealdholt's two new Quest steps, walking at life size in the village (`ealdholt.teleport`,
  `ealdholt.comfort`), in all six languages first. In the battle, Settings, Chapters, Chronicles and Showcase were
  already voiced in the first pass and cost nothing. Then the milestone-2 lessons, Mixed Reality, the hand menu and
  Online Duel, in all six languages, ready for when their screens arrive. Every line of this pass passed its first take:
  2,642 characters requested (858 for House Ealdholt's two steps, 1,784 for milestone 2). The account's own character
  counter rose by 1,124 over the pass (it counts this model's characters at its own rate).

## How each take was checked (automatically, before it was kept)

The First Lesson's check (`../tutorial/PROVENANCE.md`): Scribe (`scribe_v1`) transcribes the take and the words must match
(0.85; 0.8 for zh-CN and ja; 0.75 for Nigerian Pidgin with its spelling rule); no clipped samples; trimmed and levelled to
**-19 LUFS** integrated, true peak at most **-1.5 dBTP**; no line longer than 10 s (the First Lesson's lines keep 9 s; the
lessons' lines run to about 100 characters); encoded as 44.1 kHz mono MP3 at 80 kbps.
Rules added for the lessons, applied to takes already made (no new characters): names said in Japanese come back in
katakana (クラウンフォール for Crownfall), and French plural endings are silent (Bataille / Batailles). One Japanese line
(House Ealdholt, Time) was rewritten shorter after its takes ran past 9 s.

A lesson for My Legacy's fallback screen was voiced and then withdrawn at the creator's request (My Legacy is House
Ealdholt): its files were removed, and the characters it used stay counted in `takes.json`'s ledger and in the totals
below. Welcome's My Legacy line was rewritten to describe House Ealdholt and voiced again.

"""
REVIEW = """## Native review

The Simplified Chinese, Japanese and Nigerian Pidgin lines are the author's own and need a native speaker's review, of the
words and of the reading (George is an English voice; his Pidgin is read with an English accent). Passing the transcript
check proves the words are said, not that they sound native. Where Scribe wrote other Japanese words (a homophone, or
perhaps a misreading), the take deserves a listen: 等身大 heard as 同心台 and 離せば as 話せば (`ealdholt.teleport`), 盤 as バン or パン
(`mixed-reality.table`, `mixed-reality.place`), and 指先 as 実践 (`hand-menu.choose`). A language or a line can be dropped from `index.ts`: the
lesson then speaks it in English under the player's own captions, or shows the caption alone.
"""

def main():
    d = json.load(open(os.path.join(OUT, 'takes.json')))
    spent = {}
    for t in d['takes'] + d.get('ledger', []): spent[t['locale']] = spent.get(t['locale'], 0) + t['characters']
    order = []
    for t in d['takes']:
        if t['line'] not in order: order.append(t['line'])
    out = [HEAD.rstrip() + '\n', '## Characters used\n', '| Language | Characters (every request, retakes included) | Lines voiced | Files |', '| --- | --- | --- | --- |']
    for loc in LOCALES:
        p = {t['line']: t for t in d['takes'] if t['locale'] == loc and t['passed']}
        out.append(f"| {NAMES[loc]} (`{loc}`) | {spent.get(loc, 0)} | {len(p)} | {sum(t['bytes'] for t in p.values()) // 1024} KB |")
    out.append(f"\nTotal: {sum(spent.values())} characters.\n")
    out.append(REVIEW)
    out.append('## Every line, as said and as heard')
    esc = lambda s: s.replace('|', '/')
    for loc in LOCALES:
        out.append(f"\n### {NAMES[loc]} (`{loc}/`)\n\n| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |\n| --- | --- | --- | --- | --- | --- |")
        for line in order:
            t = [t for t in d['takes'] if t['locale'] == loc and t['line'] == line and t['passed']]
            if t:
                t = t[-1]
                out.append(f"| `{line}` | {esc(t['text'])} | {esc(t['heard'])} | {t['match']:.2f} | {t['dur']:.2f} s | {t['lufs']} / {t['tp']} |")
    open(os.path.join(OUT, 'PROVENANCE.md'), 'w').write('\n'.join(out) + '\n')

if __name__ == '__main__':
    main()
