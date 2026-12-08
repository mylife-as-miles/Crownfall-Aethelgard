#!/usr/bin/env python3
"""Writes ../PROVENANCE.md from ../takes.json: the hand-written header and native-review notes kept in this file, then the
characters used and every line as said and as heard."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.dirname(HERE)
NAMES = {'en': 'English', 'es': 'Spanish', 'fr': 'French', 'zh-CN': 'Simplified Chinese', 'ja': 'Japanese', 'pcm': 'Nigerian Pidgin'}
ORDER = ['welcome', 'move', 'answer', 'capture', 'grab', 'scale', 'turn', 'palm', 'mate', 'finale', 'hint', 'practice']
HEAD = '# The First Lesson\'s narration: provenance\n\nEvery file in this folder is George, the narrator of Crownfall\'s opening film, reading the First Lesson\'s lines\n(`shared/play/tutorial/lines.ts`). The game plays them from `main game/src/play/tutorial/LessonRuntime.ts`; `index.ts`\nhere lists them for the bundle, as `web/src/audio/opening-assets.ts` lists the opening\'s clips.\n\n## How they were made\n\n- Voice: ElevenLabs premade voice **George**, id `JBFqnCBsd6RMkjVDRZzb` (the opening film\'s narrator, and Korvenia\'s King in\n  the King\'s Gambit cast, `web/sound-design/gambit/plan.json`).\n- Model and settings, matched to the game\'s earlier George takes (`web/sound-design/gambit/tools/make.py`): `eleven_v4`,\n  stability 0.3, similarity boost 0.8, style 0.6, speaker boost on; requested as `mp3_44100_192`. No audio tags, no\n  language code (the model reads the language from the text).\n- Called only through the session\'s network proxy, with the placeholder header `xi-api-key: dummy`; the proxy supplies the\n  key. No key was read, printed or stored.\n- Tool: `tools/make-voice.py` (lines from `tools/lines-json.ts`). Every take, its transcript and its measurements are in\n  `takes.json`.\n- Date: 20 November 2026.\n\n## How each take was checked (automatically, before it was kept)\n\n1. **Heard:** ElevenLabs Scribe (`scribe_v1`, same proxy) transcribed the take, and the transcript was compared with the\n   line (Python `difflib` ratio over words; over characters for Chinese and Japanese). Pass at 0.85; 0.8 for zh-CN and ja.\n   French `-ez`/`-er` endings, which sound alike, count as one. Nigerian Pidgin passes at 0.75, its own spellings counted\n   as the English words they sound like (`di`/the, `dat`/that, `dem`/them, `im`/him, `too`/2), and word breaks forgiven.\n2. **Clean:** no clipped sample in the decoded take.\n3. **Level:** trimmed of leading and trailing silence (-48 dB), 0.12 s of lead-in and 0.25 s of tail added, levelled to the\n   game\'s voice level, **-19 LUFS integrated** (EBU R128, as the gambit voices sit at -19.2 to -19.5) through a transparent\n   peak limiter, true peak at most -1.5 dBTP.\n4. **Length:** no line longer than 9 s.\n\nA take that failed was taken again, up to three takes a line. Kept takes are encoded as the gambit voices are: 44.1 kHz\nmono MP3, 80 kbps CBR (libmp3lame), and measured again as encoded.\n\nRetakes, from the run\'s log: French `mate` failed three times at 0.84 because Scribe wrote the imperatives *Menacez,\nlaissez, Trouvez* as the infinitives *Menacer, laisser, Trouver* (the same sounds); with the `-ez`/`-er` rule its first take\npasses at 1.00. Nigerian Pidgin `capture`, `scale`, `turn` and `hint` were retaken (`turn` and `hint` three times) before\nthe Pidgin spelling rule existed; Scribe wrote "No be that one. Follow the light" for "No be dat one. Follow di light",\nand "TurnAM 2" for "Turn am too". With the rule every first take passes.\n\n'
REVIEW = "\n\nThe Spanish and French lines were written with care and check cleanly. **The Simplified Chinese, Japanese and Nigerian\nPidgin lines are the author's own and need a native speaker's review**, of the words and of the reading: George is an\nEnglish voice, and his Pidgin is read with an English accent. They passed the transcript check above; that proves the words\nare said, not that they sound native. If a reviewer prefers, remove that language from `index.ts` and the lesson speaks it in\nEnglish under its own subtitles (`narrationLocale`).\n\n"

def main():
    d = json.load(open(os.path.join(OUT, 'takes.json')))
    spent = d.get('spent', {})
    out = [HEAD.rstrip() + '\n', '## Characters used\n', '| Language | Characters (every request, retakes included) | Lines voiced | Files |', '| --- | --- | --- | --- |']
    for loc in ['en', 'fr', 'es', 'ja', 'zh-CN', 'pcm']:
        p = [t for t in d['takes'] if t['locale'] == loc and t['passed']]
        out.append(f"| {NAMES[loc]} (`{loc}`) | {spent.get(loc, 0)} | {len(p)} / {len(ORDER)} | {sum(t['bytes'] for t in p) // 1024} KB |")
    out.append(f"\nTotal: {sum(spent.values())} characters.\n")
    out.append('## Native review' + REVIEW.rstrip() + '\n')
    out.append('## Every line, as said and as heard')
    esc = lambda s: s.replace('|', '/')
    for loc in ['en', 'fr', 'es', 'ja', 'zh-CN', 'pcm']:
        out.append(f"\n### {NAMES[loc]} (`{loc}/`)\n\n| Line | Said | Heard by Scribe | Match | Length | LUFS / dBTP |\n| --- | --- | --- | --- | --- | --- |")
        for line in ORDER:
            t = [t for t in d['takes'] if t['locale'] == loc and t['line'] == line and t['passed']]
            if t:
                t = t[-1]
                out.append(f"| `{line}` | {esc(t['text'])} | {esc(t['heard'])} | {t['match']:.2f} | {t['dur']:.2f} s | {t['lufs']} / {t['tp']} |")
    open(os.path.join(OUT, 'PROVENANCE.md'), 'w').write('\n'.join(out) + '\n')

if __name__ == '__main__':
    main()
