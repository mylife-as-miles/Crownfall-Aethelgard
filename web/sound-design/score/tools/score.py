"""Make the match score from web/sound-design/score/plan.json.

    <earshot venv>/bin/python -I web/sound-design/score/tools/score.py credits
    <earshot venv>/bin/python -I web/sound-design/score/tools/score.py draft d1_theme_open
    <earshot venv>/bin/python -I web/sound-design/score/tools/score.py make theme        # one generation (and a loop's glue)
    <earshot venv>/bin/python -I web/sound-design/score/tools/score.py finish theme      # cut, loop, level, encode, check
    <earshot venv>/bin/python -I web/sound-design/score/tools/score.py build             # writes web/src/audio/score-assets.ts

Everything is made with ElevenLabs (music_v2_5) through the session's network proxy, which supplies the key; no key is
read or written here. Raw generations go to $SCORE_WORK (a scratch folder outside the repository); only finished,
levelled files are written to web/src/assets/audio/score, with what made them in takes.json beside this tool.
"""
import base64, hashlib, json, os, re, subprocess, sys, tempfile, time

import numpy as np
from scipy.io import wavfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))                  # web/sound-design/score
WEB = os.path.abspath(os.path.join(ROOT, '..', '..'))              # web
OUT = os.path.join(WEB, 'src', 'assets', 'audio', 'score')
MANIFEST_TS = os.path.join(WEB, 'src', 'audio', 'score-assets.ts')
TAKES = os.path.join(HERE, 'takes.json')
WORK = os.environ.get('SCORE_WORK', os.path.join(tempfile.gettempdir(), 'score-audio-work'))
API = 'https://api.elevenlabs.io/v1'
SR = 48000
sys.dont_write_bytecode = True


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def plan():
    return json.load(open(os.path.join(ROOT, 'plan.json')))


def load_takes():
    return json.load(open(TAKES)) if os.path.exists(TAKES) else {}


def save_takes(t):
    tmp = TAKES + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(dict(sorted(t.items())), f, indent=1, ensure_ascii=False); f.write('\n')
    os.replace(tmp, TAKES)


def key(*parts):
    """Short hash of what makes a generation, so an edited plan is never answered by an old take."""
    return hashlib.sha1(json.dumps(parts, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:8]


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def ffmpeg(*args):
    r = run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', *args])
    if r.returncode:
        raise RuntimeError(r.stderr)


def duration(path):
    return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).stdout)


def get_json(url):
    r = run(['curl', '-sS', '-m', '60', url])
    return json.loads(r.stdout)


# ------------------------------------------------------------------ credits

def credits_used():
    """The account's credits used this period. Music is charged here too, though the count can lag a generation."""
    return int(get_json(f'{API}/user/subscription')['character_count'])


def music_usage(since_unix):
    """Credits charged to Music since `since_unix`, from the usage report (hourly buckets, product breakdown)."""
    now = int(time.time())
    start = since_unix - since_unix % 3600
    j = get_json(f'{API}/usage/character-stats?start_unix={start * 1000}&end_unix={(now + 3600) * 1000}'
                 f'&breakdown_type=product_type&aggregation_interval=hour')
    return {k: float(sum(v)) for k, v in j.get('usage', {}).items()}


def ledger(entry):
    os.makedirs(WORK, exist_ok=True)
    with open(os.path.join(WORK, 'credits.jsonl'), 'a') as f:
        f.write(json.dumps(entry, ensure_ascii=False) + '\n')


# ------------------------------------------------------------------ generation

def compose(name, composition_plan, store=True, timestamps=False, seed=None):
    """One music_v2_5 generation from a composition plan. Returns (mp3 path, meta). Cached by what was asked."""
    raw = os.path.join(WORK, 'raw'); os.makedirs(raw, exist_ok=True)
    body = {'composition_plan': composition_plan, 'model_id': plan()['model'], 'store_for_inpainting': store}
    if seed is not None:
        body['seed'] = seed
    if timestamps:
        body['with_timestamps'] = True
    base = os.path.join(raw, f'{name}.{key(body)}')
    if os.path.exists(base + '.json') and os.path.exists(base + '.mp3'):
        return base + '.mp3', json.load(open(base + '.json'))
    before = credits_used(); t0 = time.time()
    with open(base + '.body.json', 'w') as f:
        json.dump(body, f, ensure_ascii=False)
    # The streamed, detailed endpoint (server-sent events). The network proxy gives up on a response whose first byte
    # takes more than 30 s, and a long song takes longer than that to make: the plain endpoint failed that way on a
    # 150 s Theme after ElevenLabs had made (and charged) it. The stream's first audio arrives within seconds.
    url = f"{API}/music/detailed/stream?output_format={plan()['format']}"
    r = run(['curl', '-sS', '-N', '-m', '1200', '-X', 'POST', url, '-H', 'Content-Type: application/json',
             '--data-binary', f'@{base}.body.json', '-D', base + '.headers', '-o', base + '.resp', '-w', '%{http_code}'])
    code = r.stdout.strip()
    if code != '200':
        msg = open(base + '.resp', errors='replace').read()[:1500] if os.path.exists(base + '.resp') else r.stderr
        ledger({'name': name, 'ok': False, 'code': code, 'at': int(t0), 'before': before})
        raise RuntimeError(f'{name}: music -> {code}: {msg}')
    headers = open(base + '.headers', errors='replace').read()
    song_id = (re.findall(r'(?im)^song-id:\s*(\S+)', headers) or [None])[-1]
    info, audio, words, done = {}, {}, [], None
    for block in open(base + '.resp', encoding='utf-8').read().split('\n\n'):
        event, data = None, ''
        for line in block.split('\n'):
            if line.startswith('event:'):
                event = line[6:].strip()
            elif line.startswith('data:'):
                data += line[5:].strip()
        if not event:
            continue
        d = json.loads(data)
        if event == 'audio_chunk':
            # Slices of one MP3 stream (the first carries the ID3 header): joined in order they are the song.
            audio[d['index']] = base64.b64decode(d['audio_base64'])
            words += d.get('words_timestamps') or []
        elif event == 'done':
            done = d
        elif event == 'error':
            raise RuntimeError(f'{name}: stream error: {data[:800]}')
        else:
            info[event] = d
    if done is None or not audio:
        ledger({'name': name, 'ok': False, 'code': 'incomplete', 'at': int(t0), 'before': before})
        raise RuntimeError(f'{name}: the stream ended without its audio or its done event')
    with open(base + '.mp3', 'wb') as f:
        for i in sorted(audio):
            f.write(audio[i])
    info['words_timestamps'] = words
    song_id = song_id or done.get('song_id')
    os.remove(base + '.resp')
    after = credits_used()
    meta = {'name': name, 'song_id': song_id or info.get('song_metadata', {}).get('song_id'), 'seconds': round(duration(base + '.mp3'), 3),
            'asked_ms': sum(c.get('duration_ms', (c.get('range', {}).get('end_ms', 0) - c.get('range', {}).get('start_ms', 0)))
                            for c in composition_plan['chunks']),
            'credits_before': before, 'credits_after': after, 'took_s': round(time.time() - t0, 1), 'at': int(t0),
            'info': info, 'body': body}
    json.dump(meta, open(base + '.json', 'w'), indent=1, ensure_ascii=False)
    ledger({k: meta[k] for k in ('name', 'song_id', 'seconds', 'asked_ms', 'credits_before', 'credits_after', 'took_s', 'at')})
    print(f'  {name}: {meta["seconds"]:.1f} s, song {meta["song_id"]}, credits {before} -> {after} ({after - before:+d}), {meta["took_s"]} s')
    return base + '.mp3', meta


def cmd_draft():
    name = sys.argv[2]
    d = plan()['drafts'][name]
    mp3, meta = compose(f'draft_{name}', d['plan'], store=False, timestamps=True)
    print(mp3)
    report = listen(mp3, scribe_too='--scribe' in sys.argv)
    print(json.dumps(report, indent=1, ensure_ascii=False))


# ------------------------------------------------------------------ listening

# earshot's own mood vocabulary (earshot/data/vocab.json music_mood), plus the voice we ask for. A forced choice among
# these says which mood a cue reads as; z says how far each stands out for this sound among all of earshot's terms.
MOODS = ['epic trailer music', 'sad and melancholic music', 'dark and tense music', 'triumphant and heroic music',
         'uplifting and hopeful music', 'calm and relaxing music', 'energetic and driving music',
         'suspenseful build-up music', 'mysterious music']
VOICES = ['music with a female singer', 'instrumental music without vocals', 'a choir']


def loudness(path):
    """Integrated loudness, true peak and loudness range (EBU R128) of a file."""
    r = run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'])
    j = json.loads(r.stderr[r.stderr.rindex('{'):])
    return float(j['input_i']), float(j['input_tp']), float(j['input_lra'])


def read_wav(path):
    sr, x = wavfile.read(path)
    x = x.astype(np.float32) / (32768.0 if x.dtype == np.int16 else 1.0)
    return sr, x if x.ndim == 2 else x[:, None]


def write_wav(path, sr, x):
    wavfile.write(path, sr, (np.clip(x, -1, 1) * 32767).astype(np.int16))


def decode(src, dst, sr=SR):
    ffmpeg('-i', src, '-ac', '2', '-ar', str(sr), '-c:a', 'pcm_s16le', dst)


def tempo(path):
    """librosa's beat tracker: the tempo and the beat times, for checking the plan's BPM and finding the bar grid."""
    import librosa
    y, sr = librosa.load(path, sr=22050, mono=True)
    bpm, beats = librosa.beat.beat_track(y=y, sr=sr, units='time')
    bpm = float(np.atleast_1d(bpm)[0])
    gaps = np.diff(beats)
    return {'bpm': round(bpm, 1), 'beats': len(beats), 'median_gap_bpm': round(60 / float(np.median(gaps)), 1) if len(gaps) else None,
            'first_beat': round(float(beats[0]), 3) if len(beats) else None}


def moods(path, start=None, end=None):
    from earshot import api
    rows = {}
    for group in (MOODS, VOICES):
        m = api.match(path, group, start=start, end=end)
        for r in m['results']:
            rows[r['query']] = {'p': round(float(r['p_vs_alts']), 2), 'z': round(float(r['z']), 2)}
    best = max(MOODS, key=lambda q: rows[q]['p'])
    voice = max(VOICES, key=lambda q: rows[q]['p'])
    return {'mood': best, 'voice': voice, 'rows': rows}


def scribe(path, model='scribe_v2'):
    r = run(['curl', '-sS', '-m', '300', '-X', 'POST', f'{API}/speech-to-text', '-F', f'model_id={model}',
             '-F', 'tag_audio_events=false', '-F', 'timestamps_granularity=word', '-F', f'file=@{path}'])
    return json.loads(r.stdout)


def listen(path, scribe_too=False):
    i, tp, lra = loudness(path)
    out = {'file': os.path.basename(path), 'seconds': round(duration(path), 2), 'lufs': round(i, 1), 'tp': round(tp, 1), 'lra': round(lra, 1),
           'tempo': tempo(path), 'moods': moods(path)}
    if scribe_too:
        s = scribe(path)
        out['scribe'] = {'language': s.get('language_code'), 'p': s.get('language_probability'), 'text': s.get('text')}
    return out


def cmd_listen():
    for path in sys.argv[2:]:
        if path.startswith('--'):
            continue
        print(json.dumps(listen(path, scribe_too='--scribe' in sys.argv), indent=1, ensure_ascii=False))


def resolved_plan(name):
    """A cue's composition plan as sent: each chunk's 'conditioning' becomes a conditioning_ref on the stored song of
    the cue it names (the Theme), so the leitmotif's sound carries into every other cue."""
    takes = load_takes()
    chunks = []
    for ch in plan()['cues'][name]['plan']['chunks']:
        ch = dict(ch)
        cond = ch.pop('conditioning', None)
        if cond:
            ref = takes.get(cond['cue'], {}).get('song_id')
            if not ref:
                raise RuntimeError(f"{name} is conditioned on {cond['cue']}, which has not been made")
            ch['conditioning_ref'] = {'song_id': ref, 'range': {'start_ms': cond['start_ms'], 'end_ms': cond['end_ms']}}
            ch['condition_strength'] = cond['strength']
        chunks.append(ch)
    return {'chunks': chunks}


def glue_plan(name, song_id, body_ms):
    """The seam of a loop, made by the model: the body's last seconds, a short new chunk, the body's first seconds. The
    new chunk is written to lead from the end back into the start, so body + glue repeats with no join to hear."""
    c = plan()['cues'][name]; g = c['glue']; r = g['context_ms']
    neg = c['plan']['chunks'][0]['negative_styles']
    return {'chunks': [
        {'song_id': song_id, 'range': {'start_ms': body_ms - r, 'end_ms': body_ms}},
        {'text': '[Glue]', 'duration_ms': g['ms'], 'positive_styles': g['positive_styles'],
         'negative_styles': [s for s in neg if s not in ('slow intro', 'fade in')] + ['ending', 'fade out', 'silence'],
         'context_adherence': 'high'},
        {'song_id': song_id, 'range': {'start_ms': 0, 'end_ms': r}},
    ]}


def cmd_make():
    """One generation of a cue (a new take with --take N), and for a loop its glue. Records the song ids in takes.json."""
    name = sys.argv[2]
    c = plan()['cues'][name]
    take = int(arg('--take', '1'))
    seed = c.get('seed', 1000 + sum(map(ord, name))) + take - 1
    mp3, meta = compose(f'{name}_t{take}', resolved_plan(name), store=True, timestamps=c.get('timestamps', False) or c['kind'] != 'loop', seed=seed)
    row = {'kind': c['kind'], 'take': take, 'seed': seed, 'song_id': meta['song_id'], 'seconds': meta['seconds'], 'generated_at': meta['at']}
    if c['kind'] == 'loop' and 'cut' not in c:
        body_ms = sum(ch['duration_ms'] for ch in c['plan']['chunks'])
        gmp3, gmeta = compose(f'{name}_t{take}_glue', glue_plan(name, meta['song_id'], body_ms), store=False, seed=seed)
        row['glue_song_id'] = gmeta['song_id']; row['glue_seconds'] = gmeta['seconds']
    takes = load_takes()
    old = takes.get(name, {})
    takes[name] = {**{k: v for k, v in old.items() if k in ('history',)}, **row,
                   'history': old.get('history', []) + [{'take': take, 'song_id': meta['song_id'], 'seed': seed}]}
    save_takes(takes)
    print(json.dumps(row, indent=1))


# ------------------------------------------------------------------ finishing

def raw_of(name, take):
    """The cached raw generation of a cue's take (and its glue), from the work folder."""
    import glob
    found = sorted(glob.glob(os.path.join(WORK, 'raw', f'{name}_t{take}.*.mp3')))
    glue = sorted(glob.glob(os.path.join(WORK, 'raw', f'{name}_t{take}_glue.*.mp3')))
    if not found:
        raise RuntimeError(f'{name} take {take} has not been made')
    return found[0], (glue[0] if glue else None)


def load(path, sr=SR):
    """Decoded to float stereo at the score's rate."""
    wav = os.path.join(WORK, 'tmp', os.path.basename(path)[:-4] + f'.{sr}.wav')
    os.makedirs(os.path.dirname(wav), exist_ok=True)
    if not os.path.exists(wav) or os.path.getmtime(wav) < os.path.getmtime(path):
        decode(path, wav, sr)
    return read_wav(wav)[1].astype(np.float64)


def onset_env(x, sr=SR, hop=240):
    import librosa
    return librosa.onset.onset_strength(y=np.mean(x, axis=1).astype(np.float32), sr=sr, hop_length=hop)


def refine(env_a, a0, env_b, b0, span, search, hop=240, sr=SR):
    """Where `a` at a0 (seconds) really sits in `b`, searched within +-search of b0, by onset-envelope correlation over
    `span` seconds. The glue's quoted copies are re-rendered by the model, so their waveforms differ; their beats do not."""
    f = lambda t: int(round(t * sr / hop))
    tpl = env_a[f(a0):f(a0 + span)]
    tpl = (tpl - tpl.mean()) / (tpl.std() + 1e-9)
    best = (-9.0, b0)
    for lag in range(f(b0 - search), f(b0 + search) + 1):
        seg = env_b[lag:lag + len(tpl)]
        if lag < 0 or len(seg) < len(tpl):
            continue
        seg = (seg - seg.mean()) / (seg.std() + 1e-9)
        c = float(np.dot(tpl, seg) / len(tpl))
        if c > best[0]:
            best = (c, lag * hop / sr)
    return best[1], best[0]


def splice_gains(a, b, n):
    """Crossfade gains from a to b over n samples that keep the power steady whatever the two have in common: an
    equal-power fade, corrected for their correlation (identical audio would otherwise swell by 3 dB, and a quoted copy
    of the same bars is neither identical nor unrelated)."""
    rho = float(np.sum(a * b) / (np.sqrt(np.sum(a * a) * np.sum(b * b)) + 1e-12))
    rho = max(-0.3, min(1.0, rho))
    th = np.linspace(0, np.pi / 2, n)[:, None]
    ga, gb = np.cos(th), np.sin(th)
    k = 1.0 / np.sqrt(1 + 2 * rho * ga * gb)
    return ga * k, gb * k, rho


def make_loop(name, take):
    """A loop of body + glue. The glue generation is [the body's last seconds] [new glue] [the body's first seconds], as
    the model renders them; the loop is the body from X, then the glue output from the middle of its quote of the body's
    end to the matching point of its quote of the body's start, crossfaded in at both joins (the second baked into the
    file's first samples, so the native loop is sample-continuous). Its length is body + glue."""
    c = plan()['cues'][name]; g = c['glue']
    body_mp3, glue_mp3 = raw_of(name, take)
    B, O = load(body_mp3), load(glue_mp3)
    D = sum(ch['duration_ms'] for ch in c['plan']['chunks']) / 1000; R = g['context_ms'] / 1000; G = g['ms'] / 1000
    eb, eo = onset_env(B), onset_env(O)
    # O time t in the quote of the body's end is body time t + tail; in the quote of its start, body time t - head.
    s1 = R / 2                                                 # the first join, in the middle of the end's quote
    b1, c1 = refine(eo, s1 - 1.0, eb, D - R + s1 - 1.0, 2.0, 0.06)
    tail = b1 + 1.0 - s1
    # The loop starts on one of the body's downbeats inside the glue output's quote of the body's start, so a cue that
    # comes in at the loop's start comes in on its bar.
    import librosa
    grid = grid_of(librosa.resample(np.mean(B, 1).astype(np.float32), orig_sr=SR, target_sr=22050))
    x = grid['downbeat_s']
    while x < 0.6:
        x += grid['bar_s']
    o2, c2 = refine(eb, x - 0.5, eo, R + G + x - 0.5, 1.5, 0.06)
    head = o2 + 0.5 - x
    xf = int(0.35 * SR)
    i_b1 = int(round((s1 + tail) * SR)); i_o1 = int(round(s1 * SR))
    i_o2 = int(round((x + head) * SR)); i_x = int(round(x * SR))
    part_b = B[i_x:i_b1 + xf // 2].copy()
    part_o = O[i_o1 - xf // 2:i_o2].copy()
    # Join 1: the body hands over to the glue output across xf samples.
    a = part_b[-xf:]; b = part_o[:xf]
    ga, gb, rho1 = splice_gains(np.mean(a, 1), np.mean(b, 1), xf)
    joined = np.concatenate([part_b[:-xf], a * ga + b * gb, part_o[xf:]])
    # Join 2 (the wrap): the file opens on the glue output running on past the wrap point, fading into the body.
    run_on = O[i_o2:i_o2 + xf]; start = joined[:xf]
    ga2, gb2, rho2 = splice_gains(np.mean(run_on, 1), np.mean(start, 1), xf)
    joined[:xf] = run_on * ga2 + start * gb2
    # What the music itself does at the loop's start: the step in level from the 1.5 s before it to the 1.5 s after,
    # in the body as composed. A wrap that steps like this is the music, not the seam.
    h = int(1.5 * SR)
    lvl = lambda a, b: 10 * np.log10(np.mean(np.mean(B[a:b], axis=1) ** 2) + 1e-12)
    body_step = lvl(i_x, i_x + h) - lvl(max(0, i_x - h), i_x)
    info = {'body_s': D, 'glue_s': G, 'body_step_db': round(float(body_step), 2), 'quote_end_at': round(tail, 3), 'quote_start_at': round(head, 3), 'match': [round(c1, 2), round(c2, 2)],
            'join_rho': [round(rho1, 2), round(rho2, 2)], 'loop_s': round(len(joined) / SR, 4), 'starts_at_body': round(float(x), 3),
            'body_grid': {k: grid[k] for k in ('grid', 'downbeat_s', 'downbeat_votes')}}
    return joined, info


def make_body_loop(name, take, first, bars):
    """A loop cut from the body alone, on its bar lines: `bars` bars from bar `first` (bar 0 is the body's first downbeat
    after its opening 0.6 s, as in make_loop; bar -1 the one before), the choice and its reason in plan.json (`cut`): the
    loop ends on the downbeat where the music's own next bar sounds like the loop's first, before the body's ending.
    The bodies end as songs end, fading out, and the glue generations, asked to lead from that ending back to the start,
    carried the fade on into near-silence: make_loop kept both, a hole of 5 to 10 s every time round. So no glue is used.
    The end is placed on the body's own beat (onset correlation with the loop's start, within 60 ms of the bar count), so
    the loop is a whole number of the music's bars; the wrap is crossfaded into the file's first samples, the body
    running on past the end into the loop's start, so the native loop is sample-continuous."""
    body_mp3, _ = raw_of(name, take)
    B = load(body_mp3)
    import librosa
    grid = grid_of(librosa.resample(np.mean(B, 1).astype(np.float32), orig_sr=SR, target_sr=22050))
    bar = grid['bar_s']
    x = grid['downbeat_s']
    while x < 0.6:
        x += bar
    t_a = x + first * bar
    if t_a < 0:
        raise RuntimeError(f'{name}: bar {first} would start before the body does')
    t_b, match = refine(onset_env(B), t_a, onset_env(B), t_a + bars * bar, 1.5, 0.06)
    if match < 0.5:
        # The start's onsets do not recur clearly enough to place the end by: the bar count on the body's grid is surer.
        t_b = t_a + bars * bar
    xf = int(0.35 * SR)
    i_a, i_b = int(round(t_a * SR)), int(round(t_b * SR))
    if i_b + xf > len(B):
        raise RuntimeError(f'{name}: {bars} bars from bar {first} run past the body')
    y = B[i_a:i_b].copy()
    run_on = B[i_b:i_b + xf]
    ga, gb, rho = splice_gains(np.mean(run_on, 1), np.mean(y[:xf], 1), xf)
    y[:xf] = run_on * ga + y[:xf] * gb
    info = {'body_s': round(len(B) / SR, 3), 'from_bar': first, 'bars': bars, 'starts_at_body': round(float(t_a), 3),
            'ends_at_body': round(float(t_b), 3), 'loop_s': round(len(y) / SR, 4), 'bar_s': round((i_b - i_a) / SR / bars, 5),
            'meter': grid['meter'], 'end_match': round(float(match), 2), 'end_by': 'onsets' if match >= 0.5 else 'bars', 'wrap_rho': round(float(rho), 2),
            'body_grid': {k: grid[k] for k in ('grid', 'downbeat_s', 'downbeat_votes')}}
    return y, info


def holes(x, loop, floor_db=-40, window=1.0, step=0.1):
    """How long the music stays under floor_db, read as RMS over 1 s windows laid end to end (the measure the hole was
    found with), tried at every 0.1 s offset: the longest run of consecutive windows under the floor, in seconds, and
    where it begins. A loop is measured twice round, so a hole across its wrap counts whole. Rest's composed breaths
    (each 4-bar phrase ends on a decaying note and about a second of near-silence) fill at most one window; a fade into
    silence fills several. `quiet_100ms_s` is the same at 0.1 s resolution, for the record."""
    m = np.mean(x, axis=1)
    if loop:
        m = np.concatenate([m, m])
    w = int(window * SR)
    rms = lambda a: 10 * np.log10(np.mean(a ** 2) + 1e-12)
    best, at = 0, 0.0
    for off in range(0, w, int(step * SR)):
        run = 0
        for k, i in enumerate(range(off, len(m) - w + 1, w)):
            run = run + 1 if rms(m[i:i + w]) < floor_db else 0
            if run > best:
                best, at = run, (i - (run - 1) * w) / SR
    h = int(0.1 * SR)
    run = fine = 0
    for i in range(0, len(m) - h + 1, h):
        run = run + 1 if rms(m[i:i + h]) < floor_db else 0
        fine = max(fine, run)
    period = len(x) / SR
    return {'longest_s': round(best * window, 1), 'at_s': round(at % period if loop else at, 1), 'floor_db': floor_db,
            'quiet_100ms_s': round(fine * 0.1, 1)}


HOLE_LIMIT_S = 1.0


def trim_head(x, floor_db=-50, pre=0.004, hold=0.05):
    """Cut what comes before the first sound (a few ms kept), so the cue's attack is where it is scheduled. A sound
    counts when it lasts (something over the floor in each of its first five 10 ms): a lone tick in a generation's first
    frames with silence after it (Defeat's take 2 has one, 0.7 s before its first note) is not the cue's first sound."""
    over = np.max(np.abs(x), axis=1) > 10 ** (floor_db / 20)
    w, k = int(0.01 * SR), int(round(hold / 0.01))
    i = 0
    while True:
        rest = np.nonzero(over[i:])[0]
        if not len(rest):
            return x
        i += int(rest[0])
        if all(over[i + m * w:i + (m + 1) * w].any() for m in range(k)):
            return x[max(0, i - int(pre * SR)):]
        i += w


def trim_tail(x, floor_db=-60, keep=0.25, fade=0.6):
    level = np.max(np.abs(x), axis=1)
    idx = np.nonzero(level > 10 ** (floor_db / 20))[0]
    y = x[:min(len(x), idx[-1] + int(keep * SR))].copy() if len(idx) else x.copy()
    f = min(len(y), int(fade * SR))
    y[-f:] *= (np.linspace(1, 0, f) ** 2)[:, None]
    return y


def lufs_of(x, loop):
    """Integrated loudness of a signal; a loop is measured as it is heard, twice round."""
    tmp = os.path.join(WORK, 'tmp', 'measure.wav')
    write_wav(tmp, SR, np.concatenate([x, x]) if loop else x)
    return loudness(tmp)


def encode_mp3(x, dst, kbps):
    """LAME at the score's rate, with its gapless header; a file that comes back over -1.3 dBTP is turned down and
    encoded again."""
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    src = os.path.join(WORK, 'tmp', 'encode.wav')
    for _ in range(4):
        write_wav(src, SR, x)
        ffmpeg('-i', src, '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-id3v2_version', '0', '-write_xing', '1', dst)
        tp = loudness(dst)[1]
        if tp <= -1.3:
            return dst
        x = x * 10 ** ((-1.5 - tp) / 20)
    return dst


# ------------------------------------------------------------------ measuring a finished file

KRUMHANSL = {'major': [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
             'minor': [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]}
NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']


def key_of(y, sr=22050):
    """The key, by correlating the mean chroma with the Krumhansl-Kessler profiles: (name, r, runner-up)."""
    import librosa
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr).mean(axis=1)
    rows = []
    for mode, prof in KRUMHANSL.items():
        for k in range(12):
            rows.append((float(np.corrcoef(chroma, np.roll(prof, k))[0, 1]), f'{NOTES[k]} {mode}'))
    rows.sort(reverse=True)
    return rows[0][1], round(rows[0][0], 2), rows[1][1]


GRIDS = {'3/4 at 72': (3, 60 / 72), '4/4 at 96': (4, 60 / 96), '4/4 at 72': (4, 60 / 72)}


def grid_of(y, sr=22050, hop=256):
    """The bar grid: which of the score's grids the music keeps (3/4 at 72 BPM and 4/4 at 96 share a 2.5 s bar; 4/4 at
    72 does not), from the onset envelope's autocorrelation at the beat and at the bar; then the downbeat, as the beat
    phase where low-register onsets and harmonic change (chroma novelty) gather over the bars."""
    import librosa
    env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
    low = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop, fmax=220, n_mels=32)
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop)
    fps = sr / hop
    ac = librosa.autocorrelate(env - env.mean(), max_size=int(8 * fps))
    ac = ac / (ac[0] + 1e-12)
    at = lambda s: float(ac[max(0, int(round(s * fps)) - 2):int(round(s * fps)) + 3].max())
    scores = {name: round(at(beat) + at(meter * beat) + at(2 * meter * beat), 3) for name, (meter, beat) in GRIDS.items()}
    name = max(scores, key=scores.get)
    meter, beat = GRIDS[name]
    bar = meter * beat
    # the beat phase
    n = int(len(env) / fps / beat)
    phases = np.arange(0, beat, 0.005)
    beat0 = phases[int(np.argmax([sum(env[i] for i in (int(round((ph + k * beat) * fps)) for k in range(n)) if i < len(env)) for ph in phases]))]
    # chroma novelty: how different the next half second is from the last
    w = int(0.5 * fps)
    nov = np.zeros(chroma.shape[1])
    for i in range(w, chroma.shape[1] - w):
        a_, b_ = chroma[:, i - w:i].mean(1), chroma[:, i:i + w].mean(1)
        nov[i] = 1 - float(np.dot(a_, b_) / (np.linalg.norm(a_) * np.linalg.norm(b_) + 1e-9))
    z = lambda v: (v - v.mean()) / (v.std() + 1e-9)
    cand = []
    for j in range(meter):
        idx = [int(round((beat0 + (j + k * meter) * beat) * fps)) for k in range(n // meter)]
        idx = [i for i in idx if i < len(env)]
        cand.append((float(np.mean(low[idx])), float(np.mean(nov[idx]))))
    cl, cn = z(np.array([c[0] for c in cand])), z(np.array([c[1] for c in cand]))
    j = int(np.argmax(cl + cn))
    down = (beat0 + j * beat) % bar
    return {'grid': name, 'meter': meter, 'bpm': round(60 / beat, 2), 'bar_s': round(bar, 4), 'downbeat_s': round(down, 3),
            'scores': scores, 'downbeat_votes': [[round(float(a_), 2), round(float(b_), 2)] for a_, b_ in zip(cl, cn)]}


def seam_check(path, loop_s, meter, bpm, pad=0.0):
    """The loop played twice round, judged at the wrap: a click (high-band energy in the 6 ms over the wrap against the
    loop's own 99.5th percentile), the level (momentary loudness of the 1.5 s either side), and the beat (onset
    envelope correlation across the wrap against the same lag elsewhere)."""
    x = load(path)
    p = int(round(pad * SR))
    n = int(round(loop_s * SR))
    x = x[p:p + n]
    if len(x) < n:
        x = np.concatenate([x, np.zeros((n - len(x), 2))])
    # as the browser plays it: the inner loop, and round again
    y = np.concatenate([x, x])
    from scipy.signal import butter, sosfilt
    sos = butter(4, 4000, 'hp', fs=SR, output='sos')
    hp = sosfilt(sos, np.mean(y, axis=1))
    w = int(0.006 * SR)
    frames = np.array([np.sqrt(np.mean(hp[i:i + w] ** 2)) for i in range(0, len(hp) - w, w)])
    at = frames[max(0, n // w - 2):n // w + 2].max()
    click_ratio = float(at / (np.percentile(frames[:n // w], 99.5) + 1e-12))
    def momentary(a, b):
        seg = np.mean(y[a:b], axis=1)
        return 10 * np.log10(np.mean(seg ** 2) + 1e-12)
    h = int(1.5 * SR)
    before, after = momentary(n - h, n), momentary(n, n + h)
    # the same comparison at 40 other points of the loop: how much this music's level moves in 1.5 s anyway
    rng = np.random.default_rng(1)
    typical = [abs(momentary(p - h, p) - momentary(p, p + h)) for p in rng.integers(h, n - h, 40)]
    # The beat on either side of the wrap: its phase on a 72 BPM grid in the 5 s before and the 5 s after.
    import librosa
    env = librosa.onset.onset_strength(y=np.mean(y, axis=1).astype(np.float32), sr=SR, hop_length=240)
    fps = SR / 240; period = 60 / 72
    def phase(a, b):
        cands = np.arange(0, period, 0.004)
        score = [sum(env[i] for i in (int(round((a + ph + k * period) * fps)) for k in range(int((b - a) / period) + 1)) if i < min(len(env), int(b * fps))) for ph in cands]
        return (a + cands[int(np.argmax(score))]) % period
    jump = ((phase(loop_s, loop_s + 5) - phase(loop_s - 5, loop_s) + period / 2) % period) - period / 2
    steps = np.abs(np.diff(np.mean(x, axis=1)))
    wrap_step = float(abs(np.mean(x[0]) - np.mean(x[-1])))
    return {'click_ratio': round(click_ratio, 2), 'wrap_step_vs_p999': round(wrap_step / (np.percentile(steps, 99.9) + 1e-12), 2),
            'level_step_db': round(after - before, 2), 'beat_jump_ms': round(float(jump) * 1000),
            'typical_step_db': round(float(np.percentile(typical, 90)), 2),
            'peak_dbfs_at_wrap': round(float(20 * np.log10(np.max(np.abs(y[n - w:n + w])) + 1e-12)), 1)}


def walk(path, window=10.0):
    """Listening end to end: each window's mood, voice and nearest earshot terms, and its level, so a bad stretch (a
    garbled patch, a drop-out, a style that wanders) shows where it is."""
    from earshot import api
    total = duration(path)
    rows = []
    t = 0.0
    while t < total - 1.0:
        end = min(total, t + window)
        m = api.match(path, MOODS + VOICES, start=t, end=end)
        res = {r['query']: r for r in m['results']}
        mood = max(MOODS, key=lambda q: res[q]['p_vs_alts'])
        voice = max(VOICES, key=lambda q: res[q]['z'])
        rows.append({'at': round(t, 1), 'mood': mood, 'voice': voice, 'peak_dbfs': m.get('peak_dbfs'),
                     'near': [v['term'] for v in m.get('closest_vocab', [])][:3]})
        t += window
    return rows


def cmd_finish():
    """Cut, loop, level and encode a cue's chosen take, measure it, and record it in takes.json."""
    name = sys.argv[2]
    c = plan()['cues'][name]
    takes = load_takes()
    t = takes[name]
    take = int(arg('--take', str(t['take'])))
    loop = c['kind'] == 'loop'
    if loop:
        cut = c.get('cut')
        y, info = make_body_loop(name, take, cut['from_bar'], cut['bars']) if cut else make_loop(name, take)
    else:
        mp3, _ = raw_of(name, take)
        y = trim_tail(trim_head(load(mp3))); info = {}
    i, tp, lra = lufs_of(y, loop)
    y = y * 10 ** ((c['lufs'] - i) / 20)
    # A loop's file carries half a second of its own audio either side (its end before its start, its start after its
    # end), and the player loops between those inner points: an MP3's first and last frames are not rebuilt as a
    # continuous signal, so a loop that wrapped from the file's last sample to its first could tick there.
    pad = 0.5 if loop else 0.0
    p = int(round(pad * SR))
    body = np.concatenate([y[-p:], y, y[:p]]) if loop else y
    dst = encode_mp3(body, os.path.join(OUT, f'score_{name}.mp3'), 160)
    heard = load(dst)
    i2, tp2, lra2 = lufs_of(heard[p:p + len(y)], True) if loop else loudness(dst)
    import librosa
    mono, _ = librosa.load(dst, sr=22050, mono=True)
    grid = grid_of(mono)
    meter = grid['meter']
    key = key_of(mono)
    row = {**{k: v for k, v in t.items() if k in ('kind', 'take', 'seed', 'song_id', 'glue_song_id', 'history', 'generated_at')},
           'take': take, 'file': f'score_{name}.mp3', 'dur': round(len(y) / SR, 4), 'loop': loop, 'pad': pad,
           'lufs': round(i2, 1), 'tp': round(tp2, 1), 'lra': round(lra2, 1), 'bytes': os.path.getsize(dst),
           'meter': meter, 'grid': grid, 'key': key, 'make': info}
    if loop:
        row['seam'] = seam_check(dst, len(y) / SR, meter, grid['bpm'], pad)
        row['holes'] = holes(heard[p:p + len(y)], True)
    row['moods'] = moods(dst)
    row['walk'] = walk(dst)
    # Every kept take is transcribed: the sung ones must be French close to the lyrics, the wordless ones must have no words.
    if '--no-scribe' not in sys.argv:
        s = scribe(dst)
        row['scribe'] = {'language': s.get('language_code'), 'p': round(float(s.get('language_probability') or 0), 3), 'text': s.get('text')}
    takes[name] = row
    save_takes(takes)
    show = {k: row[k] for k in ('dur', 'lufs', 'tp', 'lra', 'bytes', 'grid', 'key') if k in row}
    print(name, json.dumps(show, ensure_ascii=False))
    for k in ('make', 'seam', 'holes', 'scribe'):
        if k in row:
            print('  ', k, json.dumps(row[k], ensure_ascii=False)[:600])
    print('   moods', row['moods']['mood'], row['moods']['voice'])
    for w in row['walk']:
        print('     ', w)


ORDER = ['theme', 'rest', 'rising', 'battle', 'peril', 'laststand', 'victory', 'defeat', 'draw']


def cmd_build():
    """Writes web/src/audio/score-assets.ts from takes.json: each finished file's URL (emitted beside the bundle, never
    inside it), its length, and where its bars fall."""
    takes = load_takes()
    rows = []
    for name in ORDER:
        t = takes[name]
        if not os.path.exists(os.path.join(OUT, t['file'])):
            raise RuntimeError(f'{t["file"]} is missing: finish {name} first')
        if t['loop']:
            # No loop may fall silent: its level (RMS over 1 s) never stays under -40 dB for more than a second, measured on
            # the file as encoded, twice round.
            p = int(round(t.get('pad', 0.0) * SR))
            h = holes(load(os.path.join(OUT, t['file']))[p:p + int(round(t['dur'] * SR))], True)
            print(f'{name}: longest stretch under {h["floor_db"]} dB RMS {h["longest_s"]} s (at {h["at_s"]} s)')
            if h['longest_s'] > HOLE_LIMIT_S:
                raise SystemExit(f'{name} falls silent for {h["longest_s"]} s at {h["at_s"]} s of its loop: fix it before building')
        g = t['grid']
        # A loop cut from its body keeps the body's bar, measured over the loop itself (make_body_loop).
        if t['loop'] and 'bar_s' in t.get('make', {}):
            g = {**g, 'bar_s': t['make']['bar_s'], 'meter': t['make']['meter']}
        # A loop starts on its first downbeat by construction (make_loop); the Theme's is measured; a closing cue has none.
        downbeat = 0.0 if t['loop'] else (round(float(g['downbeat_s']), 3) if t['kind'] == 'theme' else 0.0)
        rows.append(f'  {name}: {{ url: new URL("../assets/audio/score/{t["file"]}", import.meta.url).href, dur: {t["dur"]}, '
                    f'loop: {"true" if t["loop"] else "false"}, pad: {t.get("pad", 0.0)}, bar: {g["bar_s"]}, meter: {g["meter"]}, '
                    f'downbeat: {downbeat} }},')
    ts = '\n'.join([
        '// Generated by web/sound-design/score/tools/score.py build from plan.json and takes.json. Do not edit by hand.',
        '/* eslint-disable */',
        '',
        'export interface ScoreClip {',
        '  /** Bundled file. */',
        '  url: string;',
        "  /** Seconds: a loop's period, or the cue's length. */",
        '  dur: number;',
        '  loop: boolean;',
        "  /** Seconds of the loop's own audio the file carries before and after the loop (its end, then its start). */",
        '  pad: number;',
        '  /** Seconds in a bar, beats in a bar, and the first downbeat (seconds into the cue). */',
        '  bar: number;',
        '  meter: number;',
        '  downbeat: number;',
        '}',
        '',
        'export const SCORE_CLIPS = {',
        *rows,
        '} as const satisfies Record<string, ScoreClip>;',
        '',
        'export type ScoreClipId = keyof typeof SCORE_CLIPS;',
        '',
    ])
    open(MANIFEST_TS, 'w').write(ts)
    total = sum(os.path.getsize(os.path.join(OUT, takes[n]['file'])) for n in ORDER)
    print(f'{MANIFEST_TS}: {len(ORDER)} cues, {total / 1e6:.2f} MB')


def cmd_credits():
    used = credits_used()
    since = int(arg('--since', str(int(time.time()) - 86400)))
    print(f'credits used this period: {used}')
    print(f'usage since {since}: {music_usage(since)}')
    path = os.path.join(WORK, 'credits.jsonl')
    if os.path.exists(path):
        rows = [json.loads(l) for l in open(path)]
        print(f'{len(rows)} generations logged; sum of immediate deltas {sum(r.get("credits_after", 0) - r.get("credits_before", 0) for r in rows if r.get("credits_after"))}')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'credits'
    {'draft': cmd_draft, 'credits': cmd_credits, 'listen': cmd_listen, 'make': cmd_make, 'finish': cmd_finish, 'build': cmd_build}[cmd]()
