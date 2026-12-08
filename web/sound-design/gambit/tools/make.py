"""Make the King's Gambit match sounds from plan.json.

    <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py voices [--only id,id | --prefix sun_] [--roles bark,plea] [--redo] [--tries 3]
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py sfx    [--only id,id] [--redo] [--tries 3]
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py music  [--only id,id] [--redo]
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py built      # beds built from the takes (the fallen)
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py imported [--only id,id] [--redo]  # CC0 recordings
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py build      # writes web/src/audio/gambit-assets.ts
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py status
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/make.py credits    # what the calls cost (credits.jsonl)

Everything is made with ElevenLabs through the session's network proxy, which supplies the key; no key is read or
written here. Raw takes go to $GAMBIT_WORK (default: a scratch folder outside the repository); only the finished,
levelled files are written to web/src/assets/audio/gambit, with what made them in takes.json beside this tool.

voices  eleven_v4 text-to-speech per line; Scribe (scribe_v1) must hear the line's words (death cries: earshot must
        hear a scream). The first good take is trimmed, levelled and encoded; 'hold' is where its last word ends. A voice
        with 'fx' (VOICE_FX: Solforiz's respirators, Kwind-09's radio and helmet) is coloured before it is judged, so
        Scribe hears what ships. 'bark' lines are the pieces' short reactions (shared/play/gambit-barks.ts).
sfx     eleven_text_to_sound_v2; earshot (github.com/Leonxlnx/earshot) must hear the 'check' over every 'not'. Loops
        are kept whole (the model makes them seamless); 'slice' cuts that many single steps out of a walk. 'strike'
        clips (flesh, gore) are played at the instant of a blow. Each take is finished first (cut to its main
        transient, the low end rolled off, the silent tail cut, levelled until it is on target, encoded) and the
        encoded MP3 is what is judged: see strike_verdict for the rule. '"cut": "transient"' gives any other effect the same cut, without the
        shape check (the weapon impacts, so their hit lands on the blow). '"relevel": true' levels any other effect the way
        a strike clip is levelled: again, until the encoded file is on target (the combat cues, cue_*).
music   music_v1, instrumental. A looped bed is made seamless with an equal-power crossfade of its tail into its head.
imported  recordings made by others and given to the public domain (CC0), listed under "imported" with where they
        come from, who made them and the hash of the file: fetched once into the work folder, checked against the
        hash, then cut, pitched, faded, levelled and encoded like the effects above. A recording published inside a
        zip archive names its path there as 'member' (the archive is what is hashed). 'reverse' plays a cut
        backwards, 'lowpass' darkens it, 'relevel' levels a cut that is all spike until the encoded file is on
        target. Their sources are recorded in takes.json and credited in
        web/src/assets/audio/gambit/IMPORTED-CREDITS.md.
"""
import difflib, hashlib, json, os, re, subprocess, sys, tempfile

import numpy as np
from scipy.io import wavfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))                  # web/sound-design/gambit
WEB = os.path.abspath(os.path.join(ROOT, '..', '..'))              # web
OUT = os.path.join(WEB, 'src', 'assets', 'audio', 'gambit')
MANIFEST_TS = os.path.join(WEB, 'src', 'audio', 'gambit-assets.ts')
NPC_TS = os.path.join(WEB, '..', 'shared', 'play', 'gambit-npc-lines.ts')
TAKES = os.path.join(HERE, 'takes.json')
WORK = os.environ.get('GAMBIT_WORK', os.path.join(tempfile.gettempdir(), 'gambit-audio-work'))
API = 'https://api.elevenlabs.io/v1'
SR = 44100
sys.dont_write_bytecode = True


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def plan():
    return json.load(open(os.path.join(ROOT, 'plan.json')))


_LOADED = {}


def plan_text(line_id):
    """A line's words as written in plan.json."""
    return next(l['text'] for l in plan()['lines'] if l['id'] == line_id)


def load_takes():
    """takes.json as it is now; remembered, so save_takes writes back only what this run changed."""
    t = json.load(open(TAKES)) if os.path.exists(TAKES) else {}
    _LOADED.clear(); _LOADED.update(json.loads(json.dumps(t)))
    return t


def save_takes(t):
    """Merge this run's entries into takes.json under a lock, so voices, sfx and music can run side by side."""
    import fcntl
    os.makedirs(WORK, exist_ok=True)
    with open(os.path.join(WORK, 'takes.lock'), 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        mine = {k: v for k, v in t.items() if _LOADED.get(k) != v}        # only entries this run made or changed
        cur = json.load(open(TAKES)) if os.path.exists(TAKES) else {}
        cur.update(mine)
        _LOADED.update(json.loads(json.dumps(mine)))
        tmp = TAKES + '.tmp'
        with open(tmp, 'w') as f:
            json.dump(dict(sorted(cur.items())), f, indent=1); f.write('\n')
        os.replace(tmp, TAKES)


def key(*parts):
    """Short hash of what makes a take, so editing a line or a prompt never reuses an old take."""
    return hashlib.sha1(json.dumps(parts, sort_keys=True).encode()).hexdigest()[:8]


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def post_json(url, body, out, what=None):
    """POST to ElevenLabs; the credits each call cost (its `character-cost` header) go to $GAMBIT_WORK/credits.jsonl."""
    head = out + '.head'
    r = run(['curl', '-sS', '-m', '300', '-X', 'POST', url, '-H', 'Content-Type: application/json', '-H', 'xi-api-key: dummy',
             '--data-binary', json.dumps(body), '-o', out, '-D', head, '-w', '%{http_code}'])
    code = r.stdout.strip()
    cost = None
    if os.path.exists(head):
        found = re.search(r'^character-cost:\s*(\d+)', open(head, errors='replace').read(), re.I | re.M)
        cost = int(found.group(1)) if found else None
        os.remove(head)
    os.makedirs(WORK, exist_ok=True)
    with open(os.path.join(WORK, 'credits.jsonl'), 'a') as ledger:
        ledger.write(json.dumps({'what': what or os.path.basename(out), 'api': url.split('/v1/')[-1].split('?')[0], 'code': code,
                                 'cost': cost}) + '\n')
    if code != '200':
        msg = open(out, errors='replace').read()[:400] if os.path.exists(out) else r.stderr
        if os.path.exists(out):
            os.remove(out)
        raise RuntimeError(f'{url} -> {code}: {msg}')


def scribe(path):
    r = run(['curl', '-sS', '-m', '180', '-X', 'POST', f'{API}/speech-to-text', '-H', 'xi-api-key: dummy', '-F', 'model_id=scribe_v1',
             '-F', 'tag_audio_events=true', '-F', 'timestamps_granularity=word', '-F', f'file=@{path}'])
    return json.loads(r.stdout)


def ffmpeg(*args):
    r = run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', *args])
    if r.returncode:
        raise RuntimeError(r.stderr)


def duration(path):
    return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).stdout)


def loudness(path):
    """Integrated loudness and true peak (EBU R128) of a file. A clip under a second is measured as a seamless repeat of
    itself: R128 gates out anything shorter than its 400 ms block, so a lone footstep would otherwise read -inf."""
    loop = ['-stream_loop', '9'] if duration(path) < 1.0 else []
    r = run(['ffmpeg', '-hide_banner', '-nostats', *loop, '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'])
    j = json.loads(r.stderr[r.stderr.rindex('{'):])
    i, tp = float(j['input_i']), float(j['input_tp'])
    if not np.isfinite(i):
        raise RuntimeError(f'{path}: loudness could not be measured')
    return i, tp


def read_wav(path):
    sr, x = wavfile.read(path)
    x = x.astype(np.float32) / (32768.0 if x.dtype == np.int16 else 1.0)
    return sr, x if x.ndim == 2 else x[:, None]


def write_wav(path, sr, x):
    wavfile.write(path, sr, (np.clip(x, -1, 1) * 32767).astype(np.int16))


def decode(src, dst, stereo):
    ffmpeg('-i', src, '-ac', '2' if stereo else '1', '-ar', str(SR), '-c:a', 'pcm_s16le', dst)


def trim(x, sr, floor_db=-45, lead=0.025, tail=0.06):
    """Cut silence off both ends (keeping a short lead-in), and fade the very end."""
    level = np.max(np.abs(x), axis=1)
    thr = 10 ** (floor_db / 20)
    idx = np.nonzero(level > thr)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - int(lead * sr)); b = min(len(x), idx[-1] + int(tail * sr))
    y = x[a:b].copy()
    f = min(len(y), int(0.03 * sr))
    y[-f:] *= np.linspace(1, 0, f)[:, None]
    g = min(len(y), int(0.005 * sr))                                   # and ease in, so a take never starts on a click
    y[:g] *= np.linspace(0, 1, g)[:, None]
    return y


def tighten(x, sr, max_gap=0.16, keep=0.08, floor_db=-38, fade=0.008):
    """Shorten pauses inside a line to `keep` seconds (a frightened plea runs its words together), with short fades."""
    win = int(0.01 * sr)
    n = len(x) // win
    rms = np.sqrt(np.mean(x[:n * win].reshape(n, win, -1) ** 2, axis=(1, 2)) + 1e-12)
    quiet = 20 * np.log10(rms) < floor_db
    pieces, start, i = [], 0, 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]:
                j += 1
            if (j - i) * win > max_gap * sr and i > 0 and j < n:      # an inner pause, not the head or the tail
                cut_a = i * win + int(keep * sr / 2); cut_b = j * win - int(keep * sr / 2)
                pieces.append(x[start:cut_a]); start = cut_b
            i = j
        else:
            i += 1
    pieces.append(x[start:])
    f = int(fade * sr)
    for k in range(len(pieces) - 1):                                   # tiny fades at each join
        if len(pieces[k]) > f and len(pieces[k + 1]) > f:
            pieces[k] = pieces[k].copy(); pieces[k][-f:] *= np.linspace(1, 0, f)[:, None]
            pieces[k + 1] = pieces[k + 1].copy(); pieces[k + 1][:f] *= np.linspace(0, 1, f)[:, None]
    return np.concatenate(pieces)


def level(src_wav, dst_wav, target, ceiling=-2.0, limit=True):
    """Set integrated loudness to target; keep true peak under the ceiling (limiter on one-shots, gain only on loops)."""
    i, tp = loudness(src_wav)
    gain = target - i
    if not limit:
        gain = min(gain, ceiling - tp)
        ffmpeg('-i', src_wav, '-af', f'volume={gain:.2f}dB', '-c:a', 'pcm_s16le', dst_wav)
    else:
        lim = 10 ** (ceiling / 20)
        ffmpeg('-i', src_wav, '-af', f'volume={gain:.2f}dB,alimiter=limit={lim:.4f}:attack=2:release=40:level=false:latency=true',
               '-c:a', 'pcm_s16le', dst_wav)
    return loudness(dst_wav)


def encode(src_wav, name, stereo, kbps, out=None):
    """Encode to the bundle (or to `out`, a scratch folder, for a take that is judged before it is bundled). The encoder's overshoot can lift true peak above the limiter's ceiling, so a file that comes
    back above -1 dBTP is turned down by the excess and encoded again."""
    os.makedirs(out or OUT, exist_ok=True)
    dst = os.path.join(out or OUT, name + '.mp3')
    src = src_wav
    for _ in range(3):
        ffmpeg('-i', src, '-ac', '2' if stereo else '1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-id3v2_version', '0',
               '-write_xing', '1', dst)
        tp = loudness(dst)[1]
        if tp <= -1.0:
            break
        quieter = src_wav[:-4] + '.tp.wav'
        ffmpeg('-i', src, '-af', f'volume={-1.3 - tp:.2f}dB', '-c:a', 'pcm_s16le', quieter + '.tmp.wav'); os.replace(quieter + '.tmp.wav', quieter)
        src = quieter
    return dst


# ------------------------------------------------------------------ voices

CONTRACT = {'wanna': 'want to', 'gonna': 'going to', "dont": "do not", "don't": 'do not', "can't": 'cannot',
            'cant': 'cannot', "i'm": 'i am', "it's": 'it is', "they're": 'they are', "who's": 'who is',
            "what's": 'what is', "won't": 'will not',
            # the barks speak in contractions; Scribe may write either form, so both sides are read in full
            "didn't": 'did not', "isn't": 'is not', "wasn't": 'was not', "aren't": 'are not', "couldn't": 'could not',
            "wouldn't": 'would not', "doesn't": 'does not', "haven't": 'have not', "i've": 'i have', "you've": 'you have',
            "we've": 'we have', "they've": 'they have', "could've": 'could have', "i'll": 'i will', "you'll": 'you will',
            "they'll": 'they will', "i'd": 'i would', "you'd": 'you would', "you're": 'you are', "we're": 'we are',
            "he's": 'he is', "she's": 'she is', "that's": 'that is', "there's": 'there is', "where's": 'where is',
            "let's": 'let us', "somebody's": 'somebody is', "someone's": 'someone is', "something's": 'something is',
            # and the npc lines' (Scribe writes "who will" for "who'll" as often as not)
            "who'll": 'who will', "we'll": 'we will', "it'll": 'it will', "that'll": 'that will', "he'll": 'he will',
            "she'll": 'she will', "we'd": 'we would', "they'd": 'they would', "he'd": 'he would', "she'd": 'she would',
            "it'd": 'it would', "who'd": 'who would', "shouldn't": 'should not', "hadn't": 'had not', "hasn't": 'has not',
            "weren't": 'were not', "here's": 'here is', "how's": 'how is', "nobody's": 'nobody is', "everyone's": 'everyone is',
            "no one's": 'no one is', "would've": 'would have', "should've": 'should have', "might've": 'might have'}


# British and American spellings of one word are one word (Scribe spells the American way: "canceled", "armor").
SPELLING = {'cancelled': 'canceled', 'armour': 'armor', 'colour': 'color', 'honour': 'honor', 'favour': 'favor',
            'grey': 'gray', 'travelled': 'traveled', 'humour': 'humor', 'neighbour': 'neighbor'}


def words(s):
    s = re.sub(r'\[[^\]]*\]|\([^)]*\)', ' ', s.lower()).replace('’', "'")
    out = []
    for w in re.findall(r"[a-z']+", s):
        out += SPELLING.get(CONTRACT.get(w, w), CONTRACT.get(w, w)).split()
    return out


def heard_ok(expected, heard):
    a, b = words(expected), words(heard)
    return difflib.SequenceMatcher(None, a, b).ratio(), a, b


def forced_choice(path, terms):
    """earshot's forced choice among terms: {term: (p_vs_alts, z)} and its summary."""
    from earshot import api
    m = api.match(path, list(terms))
    return {r['query']: (float(r['p_vs_alts']), float(r['z'])) for r in m['results']}, m.get('summary', '')


def scream_ok(path):
    terms = ['a person screaming in pain', 'a person talking calmly', 'a cow mooing', 'music']
    rows, summary = forced_choice(path, terms)
    best = max(rows, key=lambda k: rows[k][0])
    return best == terms[0], f"{terms[0]}: p {rows[terms[0]][0]:.2f} z {rows[terms[0]][1]:+.1f} (best: {best})", rows


# A kingdom's voices can be coloured by what its figures wear, lightly enough that Scribe still hears every word:
# Solforiz's ornate respirators (a faint muffle: a cupped mid, the top rolled off, a hollow 1.6 ms reflection),
# Kwind-09's comm radio on its troopers and its signal officer (the band of a field radio, a little drive, a breath
# of squelch at each end), and the Foundry Bulwark's sealed helmet (two semitones down, a resonant shell).
VOICE_FX = {
    'respirator': 'highpass=f=90,equalizer=f=1100:t=q:w=1.4:g=3,equalizer=f=3300:t=q:w=1.2:g=-4,lowpass=f=5200,'
                  'aecho=1:0.85:1.6:0.22',
    'radio': 'highpass=f=320:p=2,lowpass=f=3500:p=2,equalizer=f=1800:t=q:w=1:g=3,'
             'acompressor=threshold=-22dB:ratio=4:attack=3:release=80,asoftclip=type=tanh:threshold=0.6',
    'helmet': 'rubberband=pitch=0.8909,equalizer=f=650:t=q:w=1.2:g=3,lowpass=f=4800,aecho=1:0.8:2.2:0.2',
}


def voice_fx(src, dst, fx, seed=0):
    """Colour a trimmed take as its figure is heard (VOICE_FX), at the take's own level: the levelling comes after."""
    ffmpeg('-i', src, '-af', VOICE_FX[fx], '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', dst)
    sr, x = read_wav(dst)
    if fx == 'radio':
        # A breath of squelch as the channel opens and closes, band-limited like the voice, 32 dB under its peak.
        from scipy.signal import butter, sosfilt
        rng = np.random.default_rng(seed)
        peak = float(np.max(np.abs(x))) or 1.0
        burst = sosfilt(butter(2, [700, 3200], btype='band', fs=sr, output='sos'), rng.standard_normal(int(0.05 * sr)))
        burst = (burst / (np.max(np.abs(burst)) + 1e-9) * peak * 10 ** (-32 / 20) * np.linspace(1, 0, len(burst)) ** 1.5).astype(np.float32)
        pad = np.zeros((int(0.02 * sr), 1), np.float32)
        x = np.concatenate([burst[::-1, None], pad, x, pad, burst[:, None]])
    g = min(len(x), int(0.003 * sr))                                   # the colour's own tail eased out, no click
    x[:g] *= np.linspace(0, 1, g)[:, None]; x[-g:] *= np.linspace(1, 0, g)[:, None]
    write_wav(dst, sr, x)


# What a bark may run to, by its event: a reaction is quick; the murmurs and the long silence may take a breath more.
# Barks keep their pauses and breaths (no tightening); one longer than its limit less 0.2 s is quickened, at most 12 %.
BARK_LIMIT = {'murmur': 3.8, 'idle': 3.8}
BARK_DEFAULT_LIMIT = 3.6
BARK_LUFS = {'promote': -17, 'murmur': -21, 'idle': -21}


def make_voice(line, voice, tries, takes, voice_key=''):
    work = os.path.join(WORK, 'voices'); os.makedirs(work, exist_ok=True)
    best = None
    bark = line['role'] == 'bark'
    for n in range(1, tries + 1):
        # The voice's own key is part of the hash: two kingdoms that share a premade voice never share a take.
        parts = (line['say'], voice['id'], voice_key) if voice_key else (line['say'], voice['id'])
        raw = os.path.join(work, f"{line['id']}.{key(*parts)}.{n}.mp3")
        if not os.path.exists(raw):
            body = {'text': line['say'], 'model_id': 'eleven_v4',
                    'voice_settings': {'stability': voice.get('stability', 0.3), 'similarity_boost': 0.8,
                                       'style': voice.get('style', 0.6), 'use_speaker_boost': True}}
            post_json(f"{API}/text-to-speech/{voice['id']}?output_format=mp3_44100_192", body, raw, what=f"voice {line['id']} take {n}")
        wav = raw[:-4] + '.wav'; decode(raw, wav, False)
        sr, x = read_wav(wav); y = trim(x, sr)
        if line['role'] == 'death' and len(y) > 1.9 * sr:
            y = y[:int(1.9 * sr)].copy(); f = int(0.35 * sr); y[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
        if line['role'] in ('plea', 'check'):
            # a frightened plea runs its words together; the kingdoms' joins are long enough not to clip a breath
            y = tighten(y, sr, keep=0.12, fade=0.015) if voice.get('kingdom') else tighten(y, sr)
        cut = raw[:-4] + '.trim.wav'; write_wav(cut, sr, y)
        quick = 3.3 if line['role'] == 'plea' else BARK_LIMIT.get(line.get('event'), BARK_DEFAULT_LIMIT) - 0.2 if bark else None
        if quick and len(y) > quick * sr:
            # still long: quicken the delivery, pitch kept, by at most 15 % (a bark 12 %)
            tempo = min(1.12 if bark else 1.15, len(y) / sr / (quick - 0.1))
            fast = raw[:-4] + '.fast.wav'; ffmpeg('-i', cut, '-af', f'atempo={tempo:.3f}', fast); os.replace(fast, cut)
            sr, y = read_wav(cut)
        if voice.get('fx'):
            coloured = raw[:-4] + '.fx.wav'; voice_fx(cut, coloured, voice['fx'], seed=n); os.replace(coloured, cut)
            sr, y = read_wav(cut)
        verdict = {'take': n, 'dur': round(len(y) / sr, 3)}
        if line['role'] == 'death':
            ok, summary, p = scream_ok(cut)
            verdict.update(ok=ok, earshot=summary)
        else:
            stt = scribe(cut)
            heard = stt.get('text', '')
            ratio, a, b = heard_ok(line['text'], heard)
            spoken = [w for w in stt.get('words', []) if w.get('type') == 'word']
            hold = round(spoken[-1]['end'], 3) if spoken else verdict['dur']
            verdict.update(ok=ratio >= 0.8, heard=heard, match=round(ratio, 2), hold=min(hold, verdict['dur']))
            limit = (BARK_LIMIT.get(line.get('event'), BARK_DEFAULT_LIMIT) if bark else
                     {'plea': 3.4, 'check': 3.1, 'mate': 5.0, 'whisper': 3.2, 'start': 2.8}[line['role']])
            if verdict['dur'] > limit:
                verdict['ok'] = False; verdict['why'] = f'longer than {limit} s'
        print(f"  {line['id']} take {n}: {'ok ' if verdict['ok'] else 'no '} {verdict['dur']:.2f}s  "
              f"{verdict.get('heard', verdict.get('earshot', ''))[:90]}", flush=True)
        if verdict['ok']:
            best = (cut, verdict); break
        if best is None or verdict['dur'] < best[1]['dur']:
            best = (cut, verdict)
    cut, verdict = best
    target = (BARK_LUFS.get(line.get('event'), -19) if bark else
              {'plea': -16, 'death': -17, 'check': -20, 'mate': -17, 'whisper': -22, 'start': -21}[line['role']])
    final = cut[:-9] + '.final.wav'
    lufs, tp = level(cut, final, target)
    for _ in range(6):
        # a sob or a gasp is a spike: the limiter holds it and leaves the line quiet, so it is levelled again (as the
        # strike clips are) until it is on target, and no kingdom's lines sit lower than another's
        if abs(lufs - target) <= 0.4:
            break
        again = final[:-4] + '.again.wav'; lufs, tp = level(final, again, target); os.replace(again, final)
    dst = encode(final, line['id'], False, 80)
    lufs, tp = loudness(dst)
    takes[line['id']] = {'kind': 'voice', 'role': line['role'], **({'event': line['event']} if bark else {}),
                         'voice': f"ElevenLabs {voice['name']} ({voice['id']})", **({'fx': voice['fx']} if voice.get('fx') else {}),
                         'model': 'eleven_v4', 'say': line['say'], 'take': verdict['take'], 'passed': verdict['ok'],
                         'heard': verdict.get('heard') or verdict.get('earshot'), 'dur': round(duration(dst), 3),
                         'hold': verdict.get('hold'), 'lufs': round(lufs, 1), 'tp': round(tp, 1),
                         'bytes': os.path.getsize(dst)}


# ------------------------------------------------------------------ the board's people (role "npc")
#
# The npc lines are said in each piece's own voice (same voice id, model and settings as its pleas and barks) and
# judged as they ship: each take is trimmed, quickened if long, coloured (VOICE_FX), given the shade treatment if it is
# a shade, levelled and encoded into the scratch folder, and the encoded MP3 is what Scribe and earshot hear.
NPC_WHISPERED = {'shade', 'haunted', 'trance'}
NPC_LUFS_WHISPER = -22          # the whispers, as the fallen's (ghost_*) are
NPC_LUFS = -19                  # spoken lines, as the barks
NPC_SPOKEN = 3.6                # the words run at most this long (a shade's swell and tail come on top)
NPC_SHORTEST = 0.8              # and at least this long
WHISPER_TERMS = ['a person whispering', 'a person talking calmly', 'wind', 'music', 'a cow mooing']

# The shade treatment: the dead's voice as if from the hall's far end. A reversed-reverb swell rises into its first
# word, a faint lower double (five semitones down) sits under it, the lows are thinned, and a long dark tail rings on
# after the last word. The dry voice keeps its whole top, so its consonants still carry.
SHADE_FX = {'swell': 0.38, 'swell_db': -9.0, 'swell_ir': 1.6, 'double_pitch': 0.7492, 'double_db': -16.0,
            'double_delay': 0.018, 'double_lowpass': 2200, 'highpass': 240, 'wet_db': -13.0, 'tail': 1.3,
            'tail_ir': 4.5, 'tail_lowpass': 1900, 'tail_predelay': 0.04}


def dark_ir(sr, seconds, seed, cutoff, predelay=0.0):
    """A mono, darkened stone-hall impulse (hall_ir's first channel, low-passed), unit energy."""
    from scipy.signal import butter, sosfilt
    ir = sosfilt(butter(2, cutoff, fs=sr, output='sos'), hall_ir(sr, seconds=seconds, seed=seed)[:, 0])
    ir[: int(predelay * sr)] = 0
    return (ir / np.sqrt(np.sum(ir ** 2) + 1e-12)).astype(np.float64)


def shade_fx(src, dst, seed=0):
    """The shade treatment (SHADE_FX) on a trimmed, coloured mono take, at its own level: levelling comes after."""
    from scipy.signal import butter, fftconvolve, sosfilt
    f = SHADE_FX
    sr, x = read_wav(src); x = x[:, 0].astype(np.float64)
    low = src[:-4] + '.low.wav'
    ffmpeg('-i', src, '-af', f"rubberband=pitch={f['double_pitch']}", '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', low)
    d = read_wav(low)[1][:, 0].astype(np.float64)[: len(x)]
    d = np.concatenate([np.zeros(int(f['double_delay'] * sr)), sosfilt(butter(2, f['double_lowpass'], fs=sr, output='sos'), d)])[: len(x)]
    d = np.pad(d, (0, len(x) - len(d)))
    hp = butter(2, f['highpass'], btype='high', fs=sr, output='sos')
    mix = sosfilt(hp, x + d * 10 ** (f['double_db'] / 20))
    rms = lambda v: float(np.sqrt(np.mean(v ** 2)) + 1e-12)
    # the long dark tail
    tail = int(f['tail'] * sr)
    wet = fftconvolve(mix, dark_ir(sr, f['tail_ir'], 19 + seed, f['tail_lowpass'], f['tail_predelay']))[: len(mix) + tail]
    if f.get('tail_highpass'):
        wet = sosfilt(butter(2, f['tail_highpass'], btype='high', fs=sr, output='sos'), wet)
    wet *= rms(mix) / rms(wet[: len(mix)]) * 10 ** (f['wet_db'] / 20)
    y = np.concatenate([mix, np.zeros(tail)]) + wet
    fade = int(0.9 * sr); y[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    # the swell: the first word's own reverb, reversed, rising into it
    env = np.convolve(np.abs(x), np.ones(int(0.01 * sr)) / int(0.01 * sr), mode='same')
    on = int(np.argmax(env > env.max() * 10 ** (-30 / 20)))
    sir = dark_ir(sr, f['swell_ir'], 23 + seed, 2600)
    rv = fftconvolve(mix[on: on + int(0.45 * sr)][::-1], sir)[::-1]
    swell = rv[: len(sir) - 1][-int(f['swell'] * sr):].copy()
    swell *= np.linspace(0, 1, len(swell)) ** 2
    swell *= np.max(np.abs(mix)) * 10 ** (f['swell_db'] / 20) / (np.max(np.abs(swell)) + 1e-12)
    pre = max(0, len(swell) - on)
    out = np.zeros(pre + len(y))
    out[pre:] += y
    out[pre + on - len(swell): pre + on] += swell
    g = int(0.005 * sr); out[:g] *= np.linspace(0, 1, g)
    peak = np.max(np.abs(out))
    if peak > 0.98:
        out *= 0.98 / peak
    write_wav(dst, sr, out.astype(np.float32)[:, None])
    return round(pre / sr + on / sr, 3)


def whisper_ok(path):
    """earshot's forced choice: 'a person whispering' over talking calmly, wind, music and a cow, by p >= 0.6 and z >= 2."""
    rows, _ = forced_choice(path, WHISPER_TERMS)
    best = max(rows, key=lambda k: rows[k][0])
    p, z = rows[WHISPER_TERMS[0]]
    return best == WHISPER_TERMS[0] and p >= 0.6 and z >= 2.0, {'best': best, 'p': round(p, 2), 'z': round(z, 2)}


def make_npc(line, voice, tries, takes, voice_key=''):
    import glob, shutil
    work = os.path.join(WORK, 'voices'); os.makedirs(work, exist_ok=True)
    event = line['event']
    whispered = event in NPC_WHISPERED
    target = NPC_LUFS_WHISPER if whispered else NPC_LUFS
    best = None
    for n in range(1, tries + 1):
        parts = (line['say'], voice['id'], voice_key) if voice_key else (line['say'], voice['id'])
        raw = os.path.join(work, f"{line['id']}.{key(*parts)}.{n}.mp3")
        if not os.path.exists(raw):
            body = {'text': line['say'], 'model_id': 'eleven_v4',
                    'voice_settings': {'stability': voice.get('stability', 0.3), 'similarity_boost': 0.8,
                                       'style': voice.get('style', 0.6), 'use_speaker_boost': True}}
            post_json(f"{API}/text-to-speech/{voice['id']}?output_format=mp3_44100_192", body, raw, what=f"voice {line['id']} take {n}")
        wav = raw[:-4] + '.wav'; decode(raw, wav, False)
        sr, x = read_wav(wav); y = trim(x, sr)
        cut = raw[:-4] + '.trim.wav'; write_wav(cut, sr, y)
        if len(y) > (NPC_SPOKEN - 0.2) * sr:
            # long: quicken the delivery, pitch kept, by at most 12 % (as a bark)
            tempo = min(1.12, len(y) / sr / (NPC_SPOKEN - 0.3))
            fast = raw[:-4] + '.fast.wav'; ffmpeg('-i', cut, '-af', f'atempo={tempo:.3f}', fast); os.replace(fast, cut)
        if voice.get('fx'):
            coloured = raw[:-4] + '.fx.wav'; voice_fx(cut, coloured, voice['fx'], seed=n); os.replace(coloured, cut)
        if event == 'shade':
            treated = raw[:-4] + '.shade.wav'; shade_fx(cut, treated, seed=n); os.replace(treated, cut)
        final = raw[:-4] + '.final.wav'
        lufs, tp = level(cut, final, target)
        for _ in range(6):
            if abs(lufs - target) <= 0.4:
                break
            again = final[:-4] + '.again.wav'; lufs, tp = level(final, again, target); os.replace(again, final)
        shipped = encode(final, line['id'], False, 80, out=raw[:-4] + '.ship')
        # judged as it ships
        stt = scribe(shipped)
        heard = stt.get('text', '')
        ratio, _, _ = heard_ok(line['text'], heard)
        spoken_words = [w for w in stt.get('words', []) if w.get('type') == 'word']
        dur = duration(shipped)
        first = spoken_words[0]['start'] if spoken_words else 0.0
        hold = min(round(spoken_words[-1]['end'], 3), dur) if spoken_words else dur
        verdict = {'take': n, 'dur': round(dur, 3), 'hold': hold, 'spoken': round(hold - first, 3), 'heard': heard, 'match': round(ratio, 2)}
        why = []
        if ratio < 0.8: why.append(f'match {ratio:.2f}')
        if verdict['spoken'] > NPC_SPOKEN + 0.05: why.append(f"words run {verdict['spoken']} s")
        if event != 'shade' and dur > NPC_SPOKEN + 0.05: why.append(f'runs {dur:.2f} s')     # a shade's swell and tail come on top
        if dur < NPC_SHORTEST: why.append(f'only {dur:.2f} s')
        if whispered:
            wok, info = whisper_ok(shipped)
            verdict['whisper'] = info
            if not wok: why.append(f"whisper {info}")
        verdict['ok'] = not why
        if why: verdict['why'] = '; '.join(why)
        print(f"  {line['id']} take {n}: {'ok ' if verdict['ok'] else 'no '} {dur:.2f}s m {ratio:.2f}"
              f"{' w %.2f/%+.1f' % (verdict['whisper']['p'], verdict['whisper']['z']) if whispered else ''}  {heard[:80]}"
              f"{'  [' + verdict['why'] + ']' if why else ''}", flush=True)
        score = (verdict['ok'], ratio >= 0.8, verdict.get('whisper', {}).get('p', 1), ratio)
        if best is None or score > best[0]:
            best = (score, shipped, verdict)
        if verdict['ok']:
            break
    _, shipped, verdict = best
    os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, line['id'] + '.mp3'); shutil.copyfile(shipped, dst)
    lufs, tp = loudness(dst)
    meta = {k: line[k] for k in ('ctx', 'mood', 'about') if line.get(k)}
    takes[line['id']] = {'kind': 'voice', 'role': 'npc', 'event': event, **meta,
                         'voice': f"ElevenLabs {voice['name']} ({voice['id']})", **({'fx': voice['fx']} if voice.get('fx') else {}),
                         **({'treatment': 'shade'} if event == 'shade' else {}),
                         'model': 'eleven_v4', 'say': line['say'], 'take': verdict['take'], 'passed': verdict['ok'],
                         'heard': verdict['heard'], 'match': verdict['match'], **({'whisper': verdict['whisper']} if whispered else {}),
                         'dur': round(duration(dst), 3), 'hold': verdict['hold'], 'spoken': verdict['spoken'],
                         'lufs': round(lufs, 1), 'tp': round(tp, 1), 'bytes': os.path.getsize(dst)}
    # the raw takes stay cached; what was made from them goes (the disk is small)
    for path in glob.glob(os.path.join(work, f"{line['id']}.*")):
        if path.endswith('.mp3') and not path.endswith('.ship'):
            continue
        shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)


def cmd_voices():
    p = plan(); takes = load_takes(); only = set(filter(None, (arg('--only') or '').split(',')))
    prefix = arg('--prefix')            # every line whose id starts with this (a kingdom's voices, say)
    roles = set(filter(None, (arg('--roles') or '').split(',')))       # only these roles (plea, death, bark, npc, ...)
    events = set(filter(None, (arg('--events') or '').split(',')))     # only these npc events (shade, haunted, ...)
    talk_kinds = set(filter(None, (arg('--talk') or '').split(',')))   # only these conversations (comrades, enemies)
    tries = int(arg('--tries', '3'))
    budget = int(arg('--budget', '0'))  # stop once this run's calls have cost this many credits (credits.jsonl)
    spent = 0
    for line in p['lines']:
        if only and line['id'] not in only:
            continue
        if prefix and not line['id'].startswith(prefix):
            continue
        if roles and line['role'] not in roles:
            continue
        if events and line.get('event') not in events:
            continue
        if talk_kinds and line.get('talk') and line['talk']['kind'] not in talk_kinds:
            continue
        if line['id'] in takes and '--redo' not in sys.argv and not only:
            continue
        if budget and spent >= budget:
            print(f'stopping: this run has spent {spent} credits (budget {budget})'); break
        before = ledger_total()
        voice = p['voices'][line['voice']]
        maker = make_npc if line['role'] == 'npc' else make_voice
        maker(line, voice, tries, takes, voice_key=line['voice'] if voice.get('kingdom') else '')
        save_takes(takes)
        spent += ledger_total() - before


def ledger_total():
    path = os.path.join(WORK, 'credits.jsonl')
    return sum((json.loads(l).get('cost') or 0) for l in open(path)) if os.path.exists(path) else 0


def cmd_credits():
    """What this work folder's ElevenLabs calls cost, from the `character-cost` header of each (credits.jsonl)."""
    path = os.path.join(WORK, 'credits.jsonl')
    rows = [json.loads(l) for l in open(path)] if os.path.exists(path) else []
    by = {}
    for r in rows:
        by.setdefault(r['api'].split('/')[0], [0, 0])
        by[r['api'].split('/')[0]][0] += 1; by[r['api'].split('/')[0]][1] += r.get('cost') or 0
    for api, (count, cost) in sorted(by.items()):
        print(f'{api}: {count} calls, {cost} credits')
    print(f"total: {sum(r.get('cost') or 0 for r in rows)} credits over {len(rows)} calls")


# ------------------------------------------------------------------ effects

def sfx_verdict(path, s):
    rows, summary = forced_choice(path, [s['check']] + s['not'])
    pc, z = rows[s['check']]
    best = max(rows, key=lambda k: rows[k][0])
    alt = max((v[0] for k, v in rows.items() if k != s['check']), default=0)
    # Pass: the check wins the forced choice and earshot singles it out (z >= 2), or it wins by a clear margin.
    ok = best == s['check'] and (z >= 2 or (pc >= 0.6 and pc >= 2 * alt))
    if s.get('accept_strong') and z >= 3:
        ok = True      # a bell rated 'strong' though a gong edges it in the forced choice (see plan.json 'acceptance')
    return ok, round(z, 2), round(pc, 2), summary[:200]


def slice_steps(x, sr, count):
    """Cut single footfalls out of a walk: onsets from the energy envelope, the strongest `count`, each faded out."""
    env = np.convolve(np.max(np.abs(x), axis=1), np.ones(int(0.01 * sr)) / int(0.01 * sr), mode='same')
    thr = 0.25 * env.max(); gap = int(0.18 * sr)
    onsets, last = [], -gap
    for i in range(1, len(env)):
        if env[i] > thr >= env[i - 1] and i - last > gap:
            onsets.append(i); last = i
    pieces = []
    for k, o in enumerate(onsets):
        a = max(0, o - int(0.02 * sr))
        b = min(len(x), (onsets[k + 1] - int(0.03 * sr)) if k + 1 < len(onsets) else len(x), a + int(0.55 * sr))
        seg = x[a:b].copy()
        f = min(len(seg), int(0.06 * sr)); seg[-f:] *= np.linspace(1, 0, f)[:, None]
        pieces.append((float(np.sqrt(np.mean(seg ** 2))), seg))
    pieces.sort(key=lambda t: -t[0])
    return [seg for _, seg in pieces[:count]]


def strike_cut(x, sr, lead=0.003, floor=0.3, rise=None):
    """Start a clip at its blow: drop what comes before the level first reaches `floor` of the peak (a swing, a breath of
    room), keeping `lead` seconds with a short fade-in. Returns the clip and its shape for the acceptance check."""
    a = np.max(np.abs(x), axis=1)
    at = max(0, int(np.argmax(a >= floor * a.max())) - int(lead * sr))
    if rise:      # a slow swell into the blow: start no more than `rise` seconds before it reaches half its peak
        at = max(at, int(np.argmax(a >= 0.5 * a.max())) - int(rise * sr))
    y = x[at:].copy()
    f = min(len(y), int(0.002 * sr)); y[:f] *= np.linspace(0, 1, f)[:, None]
    a = np.max(np.abs(y), axis=1)
    half = float(np.argmax(a >= 0.5 * a.max())) / sr
    return y, {'dur': round(len(y) / sr, 3), 'cut_ms': round(at / sr * 1000), 'half_peak_ms': round(half * 1000, 1)}


SQUELCH = 'a squishy wet squelch'


def audible(x, sr, down=30):
    """Seconds until the level (10 ms RMS) last stands within `down` dB of its highest."""
    n = int(0.01 * sr); m = np.mean(x ** 2, axis=1)
    e = 10 * np.log10(np.convolve(m, np.ones(n) / n, mode='same') + 1e-12)
    return float(len(e) - np.argmax(e[::-1] > e.max() - down)) / sr


def loud_time(x, sr, down=30, first=0.15):
    """Seconds the level (10 ms RMS) spends within `down` dB of its highest, and how far under that highest the
    opening `first` seconds stay (0 dB: the loudest moment is the blow itself)."""
    n = int(0.01 * sr); m = np.mean(x ** 2, axis=1)
    e = 10 * np.log10(np.convolve(m, np.ones(n) / n, mode='same') + 1e-12)
    return float(np.sum(e > e.max() - down)) / sr, float(e.max() - e[:int(first * sr)].max())


def late_db(x, sr, after=0.4, win=0.1, first=0.15):
    """The loudest `win`-second stretch starting at or after `after` s, in dB against the opening `first` s (RMS)."""
    e = np.mean(x.astype(np.float64) ** 2, axis=1); w = int(win * sr)
    c = np.cumsum(np.r_[0.0, e]); st = np.arange(int(after * sr), len(e) - w + 1, int(0.01 * sr))
    if not len(st):
        return -99.0
    return float(10 * np.log10(((c[st + w] - c[st]) / w).max() + 1e-12) - 10 * np.log10(e[:int(first * sr)].mean() + 1e-12))


def low_share(x, sr, below=150):
    """Share of a clip's energy under `below` Hz."""
    from scipy.signal import stft
    f, _, Z = stft(x.mean(axis=1), sr, nperseg=2048); ps = (np.abs(Z) ** 2).mean(axis=1)
    return float(ps[f < below].sum() / ps.sum())


def strike_finish(raw, s):
    """Finish one take of a 'strike' clip as it would ship, into the scratch folder: cut to its blow, the low end rolled
    off (the weapon, the slam and the spell own it), the silent tail cut, levelled until on target, encoded."""
    from scipy.signal import butter, sosfilt
    stereo = bool(s.get('stereo'))
    wav = raw[:-4] + '.wav'; decode(raw, wav, stereo)
    sr, x = read_wav(wav)
    y = trim(x, sr, floor_db=-50, lead=0.005, tail=0.12)
    if s.get('highpass'):
        y = sosfilt(butter(2, s['highpass'], btype='high', fs=sr, output='sos'), y, axis=0).astype(np.float32)
    y = strike_cut(y, sr, rise=0.012)[0]
    if s.get('from'):                                    # back-loaded: start where its body does, cut to a blow again
        y = strike_cut(y[int(s['from'] * sr):], sr, rise=0.012)[0]
    if s.get('end'):                                     # a second burst after a gap: stop before it
        y = y[:int(s['end'] * sr)]
    end = min(len(y), int((audible(y, sr, 40) + 0.08) * sr))            # the tail: 80 ms past the last of the sound
    y = y[:end].copy(); f = min(len(y), int(0.08 * sr)); y[-f:] *= np.linspace(1, 0, f)[:, None]
    if s.get('fade'):                                    # late energy would land on the death cry: fade [from, to] s
        a, b = int(s['fade'][0] * sr), min(len(y), int(s['fade'][1] * sr))
        if b > a:
            y = y[:b].copy(); y[a:] *= (np.linspace(1, 0, int(s['fade'][1] * sr) - a)[:b - a, None]) ** 2
    # Yield to the death cry, which starts 0.15 to 0.22 s after the blow: while any 100 ms from 0.4 s on is within 6 dB of
    # the opening, ease the clip down between 0.2 and 0.4 s to a share of its level, and hold it there; deeper each time
    # (levelling presses the opening and lifts the body back, so the share is found on the encoded file).
    shares = [1.0] if s.get('keep_late') else [1.0, 0.5, 0.35, 0.25, 0.18, 0.12, 0.08, 0.05]
    for share in shares:
        ramp = np.interp(np.arange(len(y)), [int(0.2 * sr), int(0.4 * sr)], [1.0, share]).astype(np.float32)
        dst = strike_level(raw, s, sr, y * ramp[:, None], stereo)
        check = dst[:-4] + '.late.wav'; decode(dst, check, False)
        if late_db(read_wav(check)[1], sr) <= (-6.0 if share == 1.0 else -6.3):
            break
    return dst, share


def strike_level(raw, s, sr, y, stereo):
    """Level one finished take until the encoded file is on target, and encode it into the scratch folder."""
    cut = raw[:-4] + '.strike.wav'; write_wav(cut, sr, y)
    final = raw[:-4] + '.final.wav'; aim = s['lufs']
    for _ in range(3):
        lufs, tp = level(cut, final, aim)
        for _ in range(8):
            if abs(lufs - aim) <= 0.4:
                break
            # a spiky blow: the limiter held its peaks and left it quiet, so bring it to the target again
            again = final[:-4] + '.again.wav'; lufs, tp = level(final, again, aim); os.replace(again, final)
        dst = encode(final, s['id'], stereo, 128 if stereo else 96, out=raw[:-4] + '.ship')
        miss = s['lufs'] - loudness(dst)[0]
        if abs(miss) <= 0.5:
            break
        aim += miss                                      # the encoder's peak correction took some back: aim past it
    return dst


def strike_verdict(mp3, s):
    """The rule for a 'strike' clip, on the encoded file. earshot hears its 'check' over every 'not' (sfx_verdict) and
    rates it a wet squelch (z >= 3); it runs 0.5 to 1.6 s, reaches half its peak within 30 ms, has at least 0.45 s
    of audible sound (its level last within 30 dB of its highest) and spends 0.3 s of it that loud, so one late
    drip does not count as a tail; its opening 150 ms come within 6 dB of its loudest moment, so the blow is the
    start and not a click before it; no more than 30 % of its energy is under 150 Hz; it sits within 1 LU of its
    target; and no 100 ms stretch from 0.4 s on comes within 6 dB of its opening 150 ms, because the death cry
    starts 0.15 to 0.22 s after the blow ('keep_late' keeps a take the creator has already heard, and says so).
    'opens': [term, z] also asks earshot for that term in the clip's first 0.4 s (a bone crack for the heavy blows)."""
    from earshot import api
    ok, z, pc, summary = sfx_verdict(mp3, s)
    wav = mp3[:-4] + '.check.wav'; decode(mp3, wav, False)
    sr, x = read_wav(wav)
    a = np.abs(x[:, 0]); lufs = loudness(mp3)[0]
    active, late = loud_time(x, sr)
    heard = {'squelch_z': round(float(api.match(mp3, [SQUELCH])['results'][0]['z']), 2), 'dur': round(len(x) / sr, 3),
             'half_peak_ms': round(float(np.argmax(a >= 0.5 * a.max())) / sr * 1000, 1), 'audible': round(audible(x, sr), 2),
             'active': round(active, 2), 'front_db': round(-late, 1), 'low150': round(low_share(x, sr), 2), 'lufs': round(lufs, 1),
             'late_db': round(late_db(x, sr), 1)}
    if s.get('opens'):
        head = mp3[:-4] + '.head.wav'; ffmpeg('-i', mp3, '-t', '0.4', head)
        heard['opens_z'] = round(float(api.match(head, [s['opens'][0]])['results'][0]['z']), 2)
    fails = [] if ok else ['check']
    if heard['squelch_z'] < 3: fails.append('squelch')
    if not 0.5 <= heard['dur'] <= 1.6: fails.append('length')
    if heard['half_peak_ms'] > 30: fails.append('onset')
    if heard['audible'] < 0.45 or heard['active'] < 0.3: fails.append('audible')
    if heard['front_db'] < -6: fails.append('front')
    if heard['low150'] > 0.30: fails.append('low end')
    if abs(lufs - s['lufs']) > 1.0: fails.append('level')
    if heard['late_db'] > -6:
        if s.get('keep_late'): heard['kept_late'] = True
        else: fails.append('late')
    if s.get('opens') and heard['opens_z'] < s['opens'][1]: fails.append('opening')
    heard['fails'] = fails
    return not fails, z, pc, (f"fails {fails} {heard}; " if fails else '') + summary, heard


def make_sfx(s, tries, takes):
    work = os.path.join(WORK, 'sfx'); os.makedirs(work, exist_ok=True)
    best = None
    for n in range(1, tries + 1):
        raw = os.path.join(work, f"{s['id']}.{key(s['prompt'], s['dur'], s.get('loop'))}.{n}.mp3")
        if not os.path.exists(raw):
            body = {'text': s['prompt'], 'duration_seconds': s['dur'], 'prompt_influence': s.get('influence', 0.5),
                    'model_id': 'eleven_text_to_sound_v2'}
            if s.get('loop'):
                body['loop'] = True
            post_json(f'{API}/sound-generation?output_format=mp3_44100_192', body, raw, what=f"sfx {s['id']} take {n}")
        if s.get('strike'):
            shipped, eased = strike_finish(raw, s)
            ok, z, pc, summary, heard = strike_verdict(shipped, s)
            heard['eased_to'] = eased
            if best is None or (ok, -len(heard['fails']), z, pc) > (best[1], -len(best[6]['fails']), best[2], best[3]):
                best = (raw, ok, z, pc, summary, n, heard, shipped)
            print(f"  {s['id']} take {n}: {'ok ' if ok else 'no '} z {z:+.1f} p {pc:.2f}  {summary[:150]}")
            if ok:
                break
            continue
        else:
            ok, z, pc, summary = sfx_verdict(raw, s)
        print(f"  {s['id']} take {n}: {'ok ' if ok else 'no '} z {z:+.1f} p {pc:.2f}  {summary[:110]}")
        if best is None or (ok, z, pc) > (best[1], best[2], best[3]):
            best = (raw, ok, z, pc, summary, n)
        if ok:
            break
    if s.get('strike'):
        raw, ok, z, pc, summary, n, heard, shipped = best
        import shutil
        os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, s['id'] + '.mp3'); shutil.copyfile(shipped, dst)
        lufs, tp = loudness(dst)
        takes[s['id']] = {'kind': 'sfx', 'family': s['family'], 'model': 'eleven_text_to_sound_v2', 'prompt': s['prompt'],
                          'take': n, 'passed': ok, 'earshot': {'check': s['check'], 'z': z, 'p': pc, 'summary': summary},
                          'strike': heard, 'loop': False, 'dur': round(duration(dst), 3), 'lufs': round(lufs, 1),
                          'tp': round(tp, 1), 'bytes': os.path.getsize(dst)}
        return
    raw, ok, z, pc, summary, n = best
    stereo = bool(s.get('stereo'))
    wav = raw[:-4] + '.wav'; decode(raw, wav, stereo)
    sr, x = read_wav(wav)
    files = []
    if s.get('slice'):
        for k, seg in enumerate(slice_steps(x, sr, s['slice']), 1):
            cut = raw[:-4] + f'.s{k}.wav'; write_wav(cut, sr, seg)
            final = cut[:-4] + '.final.wav'; lufs, tp = level(cut, final, s['lufs'])
            dst = encode(final, f"{s['id']}_{k}", False, 96)
            files.append((f"{s['id']}_{k}", dst, *loudness(dst)))
    else:
        # `tail`: seconds kept after the sound falls under the floor, for an echo that is part of what it is (the phoenix's cry)
        y = x if s.get('loop') else trim(x, sr, floor_db=-50, lead=0.005, tail=s.get('tail', 0.12))
        if s.get('cut') == 'transient':
            y = strike_cut(y, sr)[0]
        if s.get('relevel'):
            # a spiky one-shot (the combat cues): levelled until the encoded file is on target, as the flesh is
            import shutil
            shipped = strike_level(raw, s, sr, y, stereo)
            os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, s['id'] + '.mp3'); shutil.copyfile(shipped, dst)
        else:
            cut = raw[:-4] + '.trim.wav'; write_wav(cut, sr, y)
            final = cut[:-9] + '.final.wav'; lufs, tp = level(cut, final, s['lufs'], limit=not s.get('loop'))
            dst = encode(final, s['id'], stereo, 128 if stereo else 96)
        files.append((s['id'], dst, *loudness(dst)))
    for name, dst, lufs, tp in files:
        takes[name] = {'kind': 'sfx', 'family': s['family'], 'model': 'eleven_text_to_sound_v2', 'prompt': s['prompt'],
                       'take': n, 'passed': ok, 'earshot': {'check': s['check'], 'z': z, 'p': pc, 'summary': summary},
                       'loop': bool(s.get('loop')), 'dur': round(duration(dst), 3), 'lufs': round(lufs, 1),
                       'tp': round(tp, 1), 'bytes': os.path.getsize(dst)}


def cmd_sfx():
    p = plan(); takes = load_takes(); only = set(filter(None, (arg('--only') or '').split(',')))
    tries = int(arg('--tries', '3'))
    for s in p['sfx']:
        if only and s['id'] not in only:
            continue
        done = s['id'] in takes or f"{s['id']}_1" in takes
        if done and '--redo' not in sys.argv and not only:
            continue
        make_sfx(s, tries, takes)
        save_takes(takes)


# ------------------------------------------------------------------ music

def seamless(x, sr, fade=6.0):
    """A loop of len(x) - fade seconds whose end flows into its start (equal-power crossfade, tail into head)."""
    f = int(fade * sr); n = len(x) - f
    y = x[f:].copy()                                     # a[f:L], length n
    t = np.linspace(0, np.pi / 2, f)[:, None]
    y[n - f:] = x[len(x) - f:] * np.cos(t) + x[:f] * np.sin(t)
    return y


def cmd_music():
    p = plan(); takes = load_takes(); only = set(filter(None, (arg('--only') or '').split(',')))
    work = os.path.join(WORK, 'music'); os.makedirs(work, exist_ok=True)
    for m in p['music']:
        if only and m['id'] not in only:
            continue
        if m['id'] in takes and '--redo' not in sys.argv and not only:
            continue
        raw = os.path.join(work, m['id'] + '.mp3')
        if not os.path.exists(raw) or '--redo' in sys.argv:
            post_json(f'{API}/music?output_format=mp3_44100_192',
                      {'prompt': m['prompt'], 'music_length_ms': m['ms'], 'model_id': 'music_v1', 'force_instrumental': True}, raw,
                      what=f"music {m['id']}")
        wav = raw[:-4] + '.wav'; decode(raw, wav, True)
        sr, x = read_wav(wav)
        y = seamless(x, sr) if m.get('loop') else trim(x, sr, floor_db=-55, lead=0.0, tail=0.4)
        if not m.get('loop'):
            f = min(len(y), int(1.2 * sr)); y[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
        cut = raw[:-4] + '.cut.wav'; write_wav(cut, sr, y)
        final = raw[:-4] + '.final.wav'; lufs, tp = level(cut, final, m['lufs'], limit=not m.get('loop'))
        dst = encode(final, m['id'], True, 128)
        lufs, tp = loudness(dst)
        from earshot import api
        d = api.describe(dst)
        print(f"  {m['id']}: {duration(dst):.1f}s  {lufs:.1f} LUFS  {d['summary'][:140]}")
        takes[m['id']] = {'kind': 'music', 'family': m['family'], 'model': 'music_v1 (instrumental)', 'prompt': m['prompt'],
                          'loop': bool(m.get('loop')), 'dur': round(duration(dst), 3), 'lufs': round(lufs, 1),
                          'tp': round(tp, 1), 'earshot': d['summary'][:200], 'bytes': os.path.getsize(dst)}
        save_takes(takes)


# ------------------------------------------------------------------ built beds

def hall_ir(sr, seconds=3.6, seed=7):
    """A synthetic stone-hall impulse response: decorrelated stereo noise, decaying, darkening as it dies."""
    from scipy.signal import butter, sosfilt
    rng = np.random.default_rng(seed)
    n = int(seconds * sr); t = np.arange(n) / sr
    ir = rng.standard_normal((n, 2)) * np.exp(-6.9 * t / seconds)[:, None]       # -60 dB at `seconds`
    early, late = sosfilt(butter(2, 6000, fs=sr, output='sos'), ir, axis=0), sosfilt(butter(2, 1800, fs=sr, output='sos'), ir, axis=0)
    mix = np.clip(t / seconds * 2.5, 0, 1)[:, None]
    ir = early * (1 - mix) + late * mix
    ir[: int(0.012 * sr)] = 0                                                    # pre-delay
    return ir / np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True))


def build_souls(spec, takes, seed=33):
    """The fallen: whispers scattered round a seamless loop, unintelligible and far away."""
    from scipy.signal import butter, fftconvolve, resample, sosfilt
    rng = np.random.default_rng(seed)
    sources = [c for c in [f'ghost_{x}' for x in 'abcdefghij'] + ['start_a', 'start_b'] if c in takes]
    work = os.path.join(WORK, 'built'); os.makedirs(work, exist_ok=True)
    clips = []
    for c in sources:
        wav = os.path.join(work, c + '.wav'); decode(os.path.join(OUT, c + '.mp3'), wav, False)
        clips.append(read_wav(wav)[1][:, 0])
    n = int(spec['dur'] * SR); dry = np.zeros((n, 2), np.float32)
    events = int(spec['dur'] * 0.85)
    for _ in range(events):
        x = clips[rng.integers(len(clips))].copy()
        if rng.random() < 0.6:
            x = x[::-1]                                                          # reversed: no words to catch
        semis = rng.uniform(-3, 3)
        x = resample(x, max(16, int(len(x) * 2 ** (-semis / 12)))).astype(np.float32)
        g = 10 ** (rng.uniform(-9, 0) / 20); pan = rng.uniform(-0.85, 0.85)
        lr = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)], np.float32)
        at = int(rng.integers(n))
        for k in range(2):                                                       # wrap round the loop
            idx = (at + np.arange(len(x))) % n
            np.add.at(dry[:, k], idx, x * g * lr[k])
    ir = hall_ir(SR)
    wet = np.stack([fftconvolve(dry[:, k], ir[:, k]) for k in range(2)], axis=1)
    folded = wet[:n].copy(); tail = wet[n:]
    while len(tail):                                                             # circular: the tail lands on the head
        m = min(len(tail), n); folded[:m] += tail[:m]; tail = tail[m:]
    y = 0.22 * dry + folded
    y = sosfilt(butter(2, [160, 3400], btype='band', fs=SR, output='sos'), y, axis=0)
    # settle the filter's start-up by running the loop through twice and keeping the second pass
    y2 = sosfilt(butter(2, [160, 3400], btype='band', fs=SR, output='sos'), np.concatenate([0.22 * dry + folded] * 2), axis=0)[n:]
    y = (y2 / (np.max(np.abs(y2)) + 1e-9) * 0.7).astype(np.float32)
    cut = os.path.join(work, spec['id'] + '.wav'); write_wav(cut, SR, y)
    final = os.path.join(work, spec['id'] + '.final.wav'); lufs, tp = level(cut, final, spec['lufs'], limit=False)
    dst = encode(final, spec['id'], True, 112)
    lufs, tp = loudness(dst)
    rows, summary = forced_choice(dst, ['people whispering', 'wind', 'music', 'a crowd cheering'])
    ok = max(rows, key=lambda k: rows[k][0]) == 'people whispering'
    print(f"  {spec['id']}: {'ok ' if ok else 'no '} {duration(dst):.1f}s {lufs:.1f} LUFS  p {rows['people whispering'][0]:.2f} "
          f"z {rows['people whispering'][1]:+.1f}  {summary[:100]}")
    takes[spec['id']] = {'kind': 'built', 'family': spec['family'], 'from': spec['from'], 'sources': sources, 'events': events,
                         'seed': seed, 'loop': True, 'passed': ok,
                         'earshot': {'check': 'people whispering', 'p': round(rows['people whispering'][0], 2),
                                     'z': round(rows['people whispering'][1], 2)},
                         'dur': round(duration(dst), 3), 'lufs': round(lufs, 1), 'tp': round(tp, 1), 'bytes': os.path.getsize(dst)}


def cmd_built():
    p = plan(); takes = load_takes()
    for spec in p.get('built', []):
        build_souls(spec, takes)
        save_takes(takes)


# ------------------------------------------------------------------ imported

def fetch(src):
    """An imported sound's source file, fetched once into the work folder and checked against the hash in plan.json.
    A recording published inside a zip archive names its path in it as `member`: the archive is what is fetched and
    hashed, and the member is read out of it by that exact name into a file of its own (never a path the archive
    chooses)."""
    path = os.path.join(WORK, 'imported', src['file'])
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        r = run(['curl', '-sfL', '-m', '180', '-o', path + '.part', src['url']])
        if r.returncode:
            raise RuntimeError(f"{src['url']}: download failed ({r.stderr.strip()})")
        os.replace(path + '.part', path)
    digest = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    if digest != src['sha256']:
        raise RuntimeError(f"{path}: sha256 {digest} is not the one recorded in plan.json ({src['sha256']})")
    if src.get('member'):
        import zipfile
        name = re.sub(r'[^A-Za-z0-9._-]', '_', os.path.basename(src['member']))
        out = os.path.join(WORK, 'imported', src['file'] + '.members', name)
        if not os.path.exists(out):
            with zipfile.ZipFile(path) as z:
                data = z.read(src['member'])
            os.makedirs(os.path.dirname(out), exist_ok=True)
            with open(out + '.part', 'wb') as f:
                f.write(data)
            os.replace(out + '.part', out)
        return out
    return path


def make_imported(s, takes):
    """One cut of a recording made by someone else (CC0): cut out, its pitch moved by `rate` (a slower, deeper
    playback), its rumble rolled off (`highpass`; `lowpass` darkens it), played backwards where `reverse` says so (a
    swell that rises into what follows it), faded, levelled and encoded like the generated effects."""
    src = fetch(s['source'])
    stereo = s.get('stereo', False)
    work = os.path.join(WORK, 'imported', s['id'])
    os.makedirs(work, exist_ok=True)
    start, end = s['cut']
    rate = s.get('rate', 1.0)
    # Resampled to SR first, so `rate` means the same for a source recorded at any rate.
    shape = [f'aresample={SR}', f'asetrate={round(SR * rate)}', f'aresample={SR}'] if rate != 1.0 else []
    shape.append(f"highpass=f={s.get('highpass', 35)}")
    if s.get('lowpass'):
        shape.append(f"lowpass=f={s['lowpass']}")
    cut = os.path.join(work, 'cut.wav')
    ffmpeg('-ss', f'{start}', '-t', f'{end - start}', '-i', src, '-ac', '2' if stereo else '1', '-ar', str(SR),
           '-af', ','.join(shape), '-c:a', 'pcm_s16le', cut)
    sr, x = read_wav(cut)
    if s.get('reverse'):
        x = x[::-1].copy()
    x = trim(x, sr, floor_db=s.get('floor', -50), lead=0.01, tail=0.08)
    rise, fall = s.get('fade', [0.004, 0.25])
    n = min(len(x), int(rise * sr))
    if n:
        x[:n] *= np.linspace(0, 1, n)[:, None]
    n = min(len(x), int(fall * sr))
    if n:
        x[-n:] *= (np.linspace(1, 0, n) ** 2)[:, None]
    if s.get('relevel'):
        # All spike (a snap, a crack, single footfalls): one pass of the limiter holds its peaks and leaves it quiet,
        # so it is levelled again until the encoded file is on target, as the flesh is.
        import shutil
        shipped = strike_level(os.path.join(work, 'take.wav'), s, sr, x, stereo)
        os.makedirs(OUT, exist_ok=True)
        dst = os.path.join(OUT, s['id'] + '.mp3')
        shutil.copyfile(shipped, dst)
    else:
        shaped = os.path.join(work, 'shaped.wav')
        write_wav(shaped, sr, x)
        levelled = os.path.join(work, 'level.wav')
        level(shaped, levelled, s['lufs'])
        dst = encode(levelled, s['id'], stereo, s.get('kbps', 96))
    i, tp = loudness(dst)
    source = s['source']
    takes[s['id']] = {
        'kind': 'imported', 'family': s['family'], 'passed': True, 'loop': False,
        'source': {'page': source['page'], 'url': source['url'], 'author': source['author'], 'license': source['license'], 'sha256': source['sha256'],
                   **({'member': source['member']} if source.get('member') else {})},
        'cut': [start, end], 'rate': rate, **({'reverse': True} if s.get('reverse') else {}), 'note': s.get('note', ''),
        'dur': round(duration(dst), 3), 'lufs': round(i, 1), 'tp': round(tp, 1), 'bytes': os.path.getsize(dst),
    }
    print(f"{s['id']}: {takes[s['id']]['dur']} s, {i:.1f} LUFS, {tp:.1f} dBTP, from {source['page']} ({source['license']}, {source['author']})")


def cmd_imported():
    p = plan(); takes = load_takes(); only = set(filter(None, (arg('--only') or '').split(',')))
    for s in p.get('imported', []):
        if only and s['id'] not in only:
            continue
        if s['id'] in takes and '--redo' not in sys.argv and not only:
            continue
        make_imported(s, takes)
        save_takes(takes)


# ------------------------------------------------------------------ manifest

def cmd_build():
    p = plan(); takes = load_takes()
    lines = {l['id']: l for l in p['lines']}
    out = ['// Generated by web/sound-design/gambit/tools/make.py build from plan.json and takes.json. Do not edit by hand.',
           '/* eslint-disable */', '',
           'export interface GambitClip {', '  /** Bundled file. */', '  url: string;', '  /** Seconds. */', '  dur: number;',
           '  /** Plea, check, mate and bark lines: where the last spoken word ends, in seconds (a subtitle leaves with it). */', '  hold?: number;',
           '  /** The line as written in plan.json (Scribe checked the take says it). */', '  text?: string;', '}', '',
           'export const GAMBIT_CLIPS = {']
    for name in sorted(takes):
        t = takes[name]
        fields = [f'url: new URL("../assets/audio/gambit/{name}.mp3", import.meta.url).href', f"dur: {t['dur']}"]
        if t.get('hold') is not None and t.get('role') in ('plea', 'check', 'mate', 'bark', 'npc'):
            fields.append(f"hold: {t['hold']}")
        if name in lines and lines[name]['text']:
            fields.append('text: ' + json.dumps(lines[name]['text']))
        out.append(f'  {name}: {{ {", ".join(fields)} }},')
    out += ['} as const satisfies Record<string, GambitClip>;', '', 'export type GambitClipId = keyof typeof GAMBIT_CLIPS;', '']
    open(MANIFEST_TS, 'w').write('\n'.join(out))
    total = sum(t['bytes'] for t in takes.values())
    print(f'{MANIFEST_TS}: {len(takes)} clips, {total / 1e6:.2f} MB')
    write_npc_table(p, takes)


def write_npc_table(p, takes):
    """shared/play/gambit-npc-lines.ts: every npc line written in plan.json, recorded or not, for the rules
    (shared/play/gambit-npc*.ts). A line sounds only once GAMBIT_CLIPS has its id, so a written line that is not yet
    recorded is skipped and the game never breaks."""
    rows = [l for l in p['lines'] if l['role'] == 'npc']
    q = json.dumps
    out = ['// Generated by web/sound-design/gambit/tools/make.py build from plan.json. Do not edit by hand.',
           '// Every npc line written in plan.json, recorded or not: a line plays only once GAMBIT_CLIPS (web/src/audio/gambit-assets.ts)',
           '// has its id. What each field means: the "npc" role in web/sound-design/gambit/plan.json.',
           '/* eslint-disable */', '',
           'export type NpcEvent = "shade" | "haunted" | "trance" | "moved" | "gossip" | "talk" | "resume" | "hand";',
           'export type NpcMood = "afraid" | "resolute" | "grieving" | "angry" | "broken";', '',
           'export interface NpcTalk {', '  exchange: string;', '  step: number;', '  with: string;', '  kind: "comrades" | "enemies";',
           '  when: "early" | "mid" | "late" | "any";', '}', '',
           'export interface NpcLine {',
           '  /** Clip id, also the GAMBIT_CLIPS key once recorded. */', '  id: string;',
           '  /** The voice in plan.json ("empire.p1"). */', '  voice: string;',
           '  event: NpcEvent;', '  ctx?: string;', '  mood?: NpcMood;', '  about?: string;', '  talk?: NpcTalk;',
           '  /** The subtitle. */', '  text: string;', '}', '',
           f'/** {len(rows)} lines written; {sum(1 for l in rows if l["id"] in takes)} recorded when this was generated. */',
           'export const NPC_LINES: readonly NpcLine[] = [']
    for l in rows:
        f = [f'id: {q(l["id"])}', f'voice: {q(l["voice"])}', f'event: {q(l["event"])}']
        for k in ('ctx', 'mood', 'about'):
            if l.get(k):
                f.append(f'{k}: {q(l[k])}')
        if l.get('talk'):
            t = l['talk']
            f.append(f'talk: {{ exchange: {q(t["exchange"])}, step: {int(t["step"])}, with: {q(t["with"])}, kind: {q(t["kind"])}, when: {q(t["when"])} }}')
        f.append(f'text: {q(l["text"])}')
        out.append('  { ' + ', '.join(f) + ' },')
    out += ['];', '']
    open(NPC_TS, 'w').write('\n'.join(out))
    print(f'{NPC_TS}: {len(rows)} npc lines')


def cmd_status():
    p = plan(); takes = load_takes()
    want = [l['id'] for l in p['lines']] + [s['id'] for s in p['sfx']] + [m['id'] for m in p['music']] + [b['id'] for b in p.get('built', [])] + [i['id'] for i in p.get('imported', [])]
    have = {k.rsplit('_', 1)[0] if k.rsplit('_', 1)[-1].isdigit() and k.startswith('steps_') else k for k in takes}
    missing = [w for w in want if w not in have]
    failed = [k for k, t in takes.items() if not t.get('passed', True)]
    print(f'{len(takes)} files; missing {len(missing)}: {missing}; kept without passing: {failed}')


if __name__ == '__main__':
    {'voices': cmd_voices, 'sfx': cmd_sfx, 'music': cmd_music, 'built': cmd_built, 'imported': cmd_imported, 'build': cmd_build, 'status': cmd_status,
     'credits': cmd_credits}.get(
        sys.argv[1] if len(sys.argv) > 1 else '', lambda: print(__doc__))()
