#!/usr/bin/env python3
"""The First Lesson's narration: George (ElevenLabs JBFqnCBsd6RMkjVDRZzb), the voice of the opening film.

  python3 make-voice.py --tsx <path to tsx> --work <scratch dir> en fr es ...

Every line of a language is said by eleven_v4 with the settings the game's other George takes used (gambit plan:
stability 0.3, similarity 0.8, style 0.6, speaker boost), through the network proxy (the request carries the
placeholder key `dummy`; the proxy supplies the real one, which this script never sees). Each take is checked
automatically before it is kept:

  - heard: ElevenLabs Scribe (scribe_v1) transcribes the take, and the words (characters for Chinese and Japanese;
    French -ez/-er homophones counted alike) must match the line (difflib ratio >= 0.85; 0.8 for zh-CN and ja; 0.75 for Nigerian Pidgin, whose spellings Scribe
    writes as the English words they sound like: di/the, dat/that, dem/them, im/him, too/2; the better of a word and a
    letter comparison, as word breaks differ);
  - clean: no clipped samples in the decoded take;
  - level: trimmed, then levelled to the game's voice level, -19 LUFS integrated (EBU R128), true peak <= -1.5 dBTP;
  - length: no line longer than 9 s.

A failed take is taken again (at most three takes a line). Passed takes are encoded as the gambit voices are (44.1 kHz
mono MP3, 80 kbps) into ../<locale>/<line>.mp3; every take, verdict and character spent is written to ../takes.json,
and ../index.ts lists the languages whose every line passed.

  python3 make-voice.py --set lessons --budget 15000 --only welcome.,ealdholt. --tsx <tsx> --work <dir> en es ...

The lessons (shared/lessons) are voiced the same way into web/src/assets/audio/lessons/<locale>/<lesson>_<step>.mp3, with
their own takes.json and index.ts. A lesson line is listed in its language as soon as it passes (the lessons fall back line
by line: to English, then to the caption alone). `--only` takes line ids or prefixes; `--budget` is the most characters this
set may ever spend, retakes included (counted from its takes.json): a line that would pass it is not requested.
"""
import argparse, array, difflib, hashlib, json, os, re, subprocess, sys, unicodedata, wave
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
LESSONS_OUT = os.path.join(os.path.dirname(OUT), 'lessons')
KNIGHTS_OUT = os.path.join(os.path.dirname(OUT), 'knights')
API = 'https://api.elevenlabs.io/v1'
VOICE = 'JBFqnCBsd6RMkjVDRZzb'
MODEL = 'eleven_v4'
SETTINGS = {'stability': 0.3, 'similarity_boost': 0.8, 'style': 0.6, 'use_speaker_boost': True}
LUFS, CEILING, KBPS, LIMIT, TRIES = -19.0, -1.5, 80, 9.0, 3
THRESHOLD = {'zh-CN': 0.8, 'ja': 0.8, 'pcm': 0.75}
ORDER = ['welcome', 'move', 'answer', 'capture', 'grab', 'scale', 'turn', 'palm', 'mate', 'finale', 'hint', 'practice']


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def ffmpeg(*args):
    r = run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', *args])
    if r.returncode:
        raise RuntimeError(r.stderr)


def tts(text, dst):
    body = dst + '.json'
    with open(body, 'w') as f:
        json.dump({'text': text, 'model_id': MODEL, 'voice_settings': SETTINGS}, f, ensure_ascii=False)
    r = run(['curl', '-sS', '-m', '180', '-o', dst, '-w', '%{http_code}', '-X', 'POST',
             f'{API}/text-to-speech/{VOICE}?output_format=mp3_44100_192',
             '-H', 'xi-api-key: dummy', '-H', 'Content-Type: application/json', '--data-binary', f'@{body}'])
    os.remove(body)
    if r.stdout.strip() != '200':
        detail = open(dst, errors='replace').read()[:300] if os.path.exists(dst) else r.stderr
        if os.path.exists(dst):
            os.remove(dst)
        raise RuntimeError(f'text-to-speech {r.stdout.strip()}: {detail}')


def scribe(path):
    r = run(['curl', '-sS', '-m', '180', '-X', 'POST', f'{API}/speech-to-text', '-H', 'xi-api-key: dummy',
             '-F', 'model_id=scribe_v1', '-F', 'tag_audio_events=false', '-F', f'file=@{path}'])
    return json.loads(r.stdout)


def loudness(path):
    r = run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'])
    j = json.loads(r.stderr[r.stderr.rindex('{'):])
    return float(j['input_i']), float(j['input_tp'])


def duration(path):
    return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).stdout)


def clipped(wav_path):
    with wave.open(wav_path) as w:
        data = array.array('h', w.readframes(w.getnframes()))
    return sum(1 for v in data if v >= 32700 or v <= -32700)


def words(text, locale):
    text = unicodedata.normalize('NFKC', text).lower()
    if locale in ('zh-CN', 'ja'):
        return [c for c in text if c.isalnum()]
    text = text.replace('’', "'")
    found = re.findall(r"[\w']+", text)
    # French -ez and -er endings sound the same (menacez, menacer): Scribe may write either.
    # French plural endings are silent too (bataille, batailles): Scribe may write either.
    return [re.sub(r'(?<=.)[sx]$', '', re.sub(r'ez$', 'er', w)) for w in found] if locale == 'fr' else found


# Nigerian Pidgin is written with its own spellings of words that sound as English ones do; Scribe writes the English.
PIDGIN_SOUNDS = {'di': 'the', 'dat': 'that', 'dis': 'this', 'dem': 'them', 'im': 'him', '2': 'too', 'two': 'too', "'em": 'am', 'em': 'am',
                 'wey': 'way', 'wetin': 'what', 'comot': 'commot', 'waka': 'walka', 'dey': 'day', 'una': 'oona', 'wan': 'want', 'don': 'done'}


# Names said in Japanese or Chinese come back from Scribe in that script: counted as the name the line spells.
NAME_SOUNDS = {'ja': {'ハウス': 'house', 'クラウンフォール': 'crownfall', 'イールドホルト': 'ealdholt', 'エールドホルト': 'ealdholt', 'イーグル': 'eagle', 'ビューズ': 'views', 'オーバービュー': 'overview'},
               'zh-CN': {'克朗福尔': 'crownfall', '皇冠陨落': 'crownfall'}}


def heard_ratio(line, heard, locale):
    for spoken, name in NAME_SOUNDS.get(locale, {}).items():
        heard = heard.replace(spoken, name)
    a, b = words(line, locale), words(heard, locale)
    if locale != 'pcm':
        return difflib.SequenceMatcher(None, a, b).ratio()
    a = [PIDGIN_SOUNDS.get(w, w) for w in a]; b = [PIDGIN_SOUNDS.get(w, w) for w in b]
    # Word breaks differ too ("turnam"): the better of the word and the letter comparison.
    return max(difflib.SequenceMatcher(None, a, b).ratio(), difflib.SequenceMatcher(None, ''.join(a), ''.join(b)).ratio())


def file_name(line_id):
    return line_id.replace('.', '_')


def make_line(locale, line_id, text, work, takes, out=None, allowance=None):
    out = out or OUT
    os.makedirs(work, exist_ok=True)
    tag = hashlib.sha1(f'{MODEL}|{json.dumps(SETTINGS, sort_keys=True)}|{text}'.encode()).hexdigest()[:10]
    for n in range(1, TRIES + 1):
        raw = os.path.join(work, f'{locale}.{file_name(line_id)}.{tag}.{n}.mp3')
        spent = 0
        if not os.path.exists(raw):
            # A retake that would pass the set's budget is not requested.
            if allowance is not None and len(text) > allowance:
                print(f'  {locale} {line_id} take {n}: not requested, over the budget', flush=True)
                return None
            tts(text, raw)
            if allowance is not None:
                allowance -= len(text)
            spent = len(text)
        wav = raw[:-4] + '.wav'
        ffmpeg('-i', raw, '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', wav)
        clip = clipped(wav)
        trim = raw[:-4] + '.trim.wav'
        edge = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04'
        ffmpeg('-i', wav, '-af', f'{edge},areverse,{edge},areverse,adelay=120:all=1,apad=pad_dur=0.25', '-c:a', 'pcm_s16le', trim)
        # Levelled as the gambit voices are: to the target, with a transparent peak limiter holding the ceiling.
        lufs, tp = loudness(trim)
        level = raw[:-4] + '.level.wav'
        ffmpeg('-i', trim, '-af', f'volume={LUFS - lufs:.2f}dB,alimiter=limit=0.75:attack=4:release=60:level=disabled', '-c:a', 'pcm_s16le', level)
        stt = scribe(level)
        heard = stt.get('text', '')
        ratio = heard_ratio(text, heard, locale)
        dur = duration(level)
        why = []
        if ratio < THRESHOLD.get(locale, 0.85): why.append(f'heard {ratio:.2f}')
        if clip: why.append(f'{clip} clipped samples')
        if dur > LIMIT: why.append(f'longer than {LIMIT} s')
        entry = {'locale': locale, 'line': line_id, 'take': n, 'text': text, 'characters': spent, 'heard': heard,
                 'language': stt.get('language_code'), 'match': round(ratio, 3), 'clipped': clip, 'dur': round(dur, 3),
                 'passed': not why, 'why': why}
        print(f"  {locale} {line_id} take {n}: {'ok ' if not why else 'no '} {dur:.2f}s match {ratio:.2f} | {heard[:80]}", flush=True)
        if not why:
            os.makedirs(os.path.join(out, locale), exist_ok=True)
            dst = os.path.join(out, locale, f'{file_name(line_id)}.mp3')
            src = level
            for _ in range(3):
                ffmpeg('-i', src, '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', f'{KBPS}k', '-id3v2_version', '0', '-write_xing', '1', dst)
                out_lufs, out_tp = loudness(dst)
                if out_tp <= CEILING + 0.2:
                    break
                quieter = raw[:-4] + '.quiet.wav'
                ffmpeg('-i', src, '-af', f'volume={CEILING - 0.2 - out_tp:.2f}dB', '-c:a', 'pcm_s16le', quieter)
                src = quieter
            entry.update(file=f'{locale}/{file_name(line_id)}.mp3', lufs=round(out_lufs, 1), tp=round(out_tp, 1), bytes=os.path.getsize(dst), dur=round(duration(dst), 3))
        takes.append(entry)
        # The intermediate WAVs are not kept (disk); the raw take stays, so a check run again costs nothing.
        for left in (wav, trim, level, raw[:-4] + '.quiet.wav'):
            if os.path.exists(left):
                os.remove(left)
        if not why:
            return entry
    return None


def write_index(takes):
    passed = {}
    for t in takes:
        if t['passed'] and t.get('file'):
            passed.setdefault(t['locale'], {})[t['line']] = t['file']
    full = {loc: lines for loc, lines in passed.items() if all(l in lines for l in ORDER)}
    rows = []
    for loc in ['en', 'es', 'fr', 'zh-CN', 'ja', 'pcm']:
        if loc not in full:
            continue
        inner = ',\n'.join(f'    {l}: new URL("./{full[loc][l]}", import.meta.url).href' for l in ORDER)
        rows.append(f'  "{loc}": {{\n{inner},\n  }},')
    path = os.path.join(OUT, 'index.ts')
    head = open(path).read().split('export const LESSON_VOICE')[0]
    body = 'export const LESSON_VOICE: Partial<Record<Locale, Readonly<Record<FirstLineId, string>>>> = {\n' + '\n'.join(rows) + '\n};\n\n'
    tail = '/** The languages George speaks every line in. */\nexport const LESSON_VOICED: ReadonlySet<Locale> = new Set(Object.keys(LESSON_VOICE) as Locale[]);\n'
    open(path, 'w').write(head + body + tail)
    return sorted(full)


def write_lessons_index(takes, order, out=None, name='LESSONS_VOICE', kind='Readonly<Record<string, string>>'):
    out = out or LESSONS_OUT
    passed = {}
    for t in takes:
        if t['passed'] and t.get('file'):
            passed.setdefault(t['locale'], {})[t['line']] = t['file']
    rows = []
    for loc in ['en', 'es', 'fr', 'zh-CN', 'ja', 'pcm']:
        lines = passed.get(loc, {})
        if not lines:
            continue
        inner = ',\n'.join(f'    "{l}": new URL("./{lines[l]}", import.meta.url).href' for l in order if l in lines)
        rows.append(f'  "{loc}": {{\n{inner},\n  }},')
    path = os.path.join(out, 'index.ts')
    head = open(path).read().split(f'export const {name}')[0]
    body = f'export const {name}: Partial<Record<Locale, {kind}>> = {{\n' + '\n'.join(rows) + '\n};\n'
    open(path, 'w').write(head + body)
    return {loc: len(lines) for loc, lines in passed.items()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--tsx', required=True)
    ap.add_argument('--work', required=True)
    ap.add_argument('--only', default='', help='comma-separated line ids')
    ap.add_argument('--redo', action='store_true', help='check and level the lines again (cached takes cost nothing)')
    ap.add_argument('--set', default='first', choices=['first', 'lessons', 'knights'], help="the First Lesson, the lessons of shared/lessons, or the Knight's Harrow")
    ap.add_argument('--budget', type=int, default=0, help='most characters this set may spend in all, retakes included')
    ap.add_argument('locales', nargs='+')
    a = ap.parse_args()
    lessons = a.set == 'lessons'
    knights = a.set == 'knights'
    global LIMIT
    # The lessons' lines run to about 100 characters (a full sentence and a half): they may last up to 10 s.
    if lessons:
        LIMIT = 10.0
    # The Knight's Harrow's lines run to a sentence and a half too, the welcome and the crowning to about 120 characters.
    if knights:
        LIMIT = 11.0
    out = LESSONS_OUT if lessons else KNIGHTS_OUT if knights else OUT
    lines = json.loads(run([a.tsx, os.path.join(HERE, 'lessons-json.ts' if lessons else 'knights-json.ts' if knights else 'lines-json.ts')]).stdout)
    order = list(lines['en'].keys()) if lessons or knights else ORDER
    takes_path = os.path.join(out, 'takes.json')
    record = json.load(open(takes_path)) if os.path.exists(takes_path) else {'voice': VOICE, 'model': MODEL, 'settings': SETTINGS, 'takes': []}
    for locale in a.locales:
        only = [o for o in a.only.split(',') if o]
        wanted = [l for l in order if not only or any(l == o or (o.endswith('.') and l.startswith(o)) for o in only)]
        # A line already passed with the same words is kept.
        done = {(t['locale'], t['line'], t['text']) for t in record['takes'] if t['passed'] and t.get('file')}
        for line_id in wanted:
            text = lines[locale][line_id]
            if not a.redo and (locale, line_id, text) in done and os.path.exists(os.path.join(out, locale, f'{file_name(line_id)}.mp3')):
                continue
            # A re-check (--redo) uses the takes already made; make_line still refuses any new request over the budget.
            if a.budget and not a.redo:
                spent_all = sum(t['characters'] for t in record['takes'] + record.get('ledger', []))
                if spent_all + len(text) > a.budget:
                    print(f'  {locale} {line_id}: not requested, the budget of {a.budget} characters would be passed ({spent_all} spent)', flush=True)
                    continue
            if a.redo:
                # The characters already spent stay in the ledger; the verdicts are replaced.
                for t in record['takes']:
                    if t['locale'] == locale and t['line'] == line_id and t['characters']:
                        record.setdefault('ledger', []).append({'locale': locale, 'line': line_id, 'characters': t['characters'], 'date': t.get('date')})
                record['takes'] = [t for t in record['takes'] if not (t['locale'] == locale and t['line'] == line_id)]
            stamp = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
            before = len(record['takes'])
            allowance = None
            if a.budget:
                allowance = a.budget - sum(t['characters'] for t in record['takes'] + record.get('ledger', []))
            result = make_line(locale, line_id, text, a.work, record['takes'], out, allowance)
            for t in record['takes'][before:]:
                t['date'] = stamp
            json.dump(record, open(takes_path, 'w'), ensure_ascii=False, indent=1)
            if not result:
                print(f'  {locale} {line_id}: FAILED after {TRIES} takes', flush=True)
    voiced = (write_lessons_index(record['takes'], order) if lessons
              else write_lessons_index(record['takes'], order, KNIGHTS_OUT, 'KNIGHT_VOICE', 'Partial<Readonly<Record<KnightLineId, string>>>') if knights
              else write_index(record['takes']))
    spent = {}
    for t in record['takes'] + record.get('ledger', []):
        spent[t['locale']] = spent.get(t['locale'], 0) + t['characters']
    record['spent'] = spent
    json.dump(record, open(takes_path, 'w'), ensure_ascii=False, indent=1)
    print('voiced:', voiced, 'characters spent:', spent)


if __name__ == '__main__':
    main()
