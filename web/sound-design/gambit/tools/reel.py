"""A listening reel of the match sound, for the creator: before, a scripted game after, and the voices of the board.

    <earshot venv>/bin/python -I web/sound-design/gambit/tools/reel.py <baseline dir> <out.mp4>
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/reel.py game <timeline.json> <out.mp4>
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/reel.py voices <kingdom> <out.mp4>
    <earshot venv>/bin/python -I web/sound-design/gambit/tools/reel.py npc <kingdom> <out.mp4>

`game` renders a scripted game's timeline (tools/reel-game.ts writes it from the real rules): every sound at the
mixer's gains and pan, the voices' and the wounds' halls, each spoken line subtitled with its speaker as the match
shows it, and what is happening above. `voices` plays every line of one kingdom's cast in context, one after another
over the hall, each subtitled: the pieces' reactions event by event, then their pleas and cries, the king's lines.
`npc` plays every recorded line of one kingdom's people (role "npc" in plan.json): the dead (shade, from the far hall),
the haunted and the carried, the hand's three, each conversation as a conversation (the two speakers apart in the
stereo field), resume, the moods, gossip, and the enemy exchanges answered by the next kingdom's voices.

<baseline dir> holds the old match sounds (the Rork-hosted files listed in web/src/assets/generated.ts) as
ambience.mp3, score.mp3, capture.mp3, check.mp3, fanfare.mp3, place.mp3 and cry_<side><rank>.mp3. The 'after' parts
use the bundled clips at the mixer's own gains for the menus' default settings (Master 65, Music 35, Effects 70), so the
balance is the game's; each part is then brought to -16 LUFS so before and after are heard at the same loudness.
"""
import json, os, subprocess, sys

import numpy as np
from scipy.io import wavfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import make  # noqa: E402

SR = 44100
OUT = make.OUT
MASTER, MUSIC, SFX = 0.65, 0.35, 0.70
G = dict(plea=1, death=0.85, check=0.95, mate=1.05, whisper=0.5, start=0.6, strike=0.6, whoosh=0.7, slam=0.6, toll=0.8,
         spell=0.7, fall=0.7, soul=1, settle=0.6, step=0.55, breath=0.7)
FONT = os.path.join(make.WEB, '..', 'main game', 'public', 'fonts', 'NotoSerif-Regular.ttf')
_cache = {}


def clip(path):
    """A clip decoded to stereo float in memory (through a pipe: the disk is small)."""
    if path not in _cache:
        r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                           capture_output=True, check=True)
        _cache[path] = np.frombuffer(r.stdout, np.float32).reshape(-1, 2).copy()
    return _cache[path]


def pcm(track):
    """A track as 16-bit stereo PCM bytes, for ffmpeg's stdin."""
    return (np.clip(track, -1, 1) * 32767).astype('<i2').tobytes()


def loudness_of(track):
    """Integrated loudness of a track in memory (EBU R128), through a pipe."""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af',
                        'loudnorm=print_format=json', '-f', 'null', '-'], input=pcm(track), capture_output=True)
    err = r.stderr.decode(errors='replace')
    return float(json.loads(err[err.rindex('{'):])['input_i'])


def new(seconds):
    return np.zeros((int(seconds * SR), 2), np.float32)


def put(track, path, at, gain=1.0, pan=0.0, until=None, rate=1.0, lowpass=None):
    x = clip(path)
    if lowpass:                                 # the mixer's low-pass on a shade's dry sound (and its send)
        from scipy.signal import butter, sosfilt
        x = sosfilt(butter(2, lowpass, fs=SR, output='sos'), x, axis=0).astype(np.float32)
    if rate != 1.0:
        from scipy.signal import resample
        x = resample(x, int(len(x) / rate)).astype(np.float32)
    if until is not None:                       # cut off (a plea under the blow), with a 60 ms ramp
        n = max(0, int((until - at) * SR)); x = x[:n].copy(); f = min(len(x), int(0.06 * SR))
        if f: x[-f:] *= np.linspace(1, 0, f)[:, None]
    lr = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)], np.float32) * np.sqrt(2)
    a = int(at * SR); b = min(len(track), a + len(x))
    if b > a: track[a:b] += x[:b - a] * gain * lr
    return len(x) / SR


def bed(track, path, start, end, gain, ramp=None):
    """A looped bed from start to end at `gain` (or a list of (time, gain) points)."""
    x = clip(path); n = int((end - start) * SR)
    reps = np.concatenate([x] * (n // len(x) + 1))[:n]
    t = np.arange(n) / SR + start
    g = np.interp(t, [p[0] for p in ramp], [p[1] for p in ramp]) if ramp else np.full(n, gain)
    a = int(start * SR); track[a:a + n] += reps * g[:, None]


def g(path):
    return os.path.join(OUT, path + '.mp3')


def level(track, target=-16.0):
    i = loudness_of(track / max(1e-9, np.abs(track).max()) * 0.5)
    y = track / max(1e-9, np.abs(track).max()) * 0.5 * 10 ** ((target - i) / 20)
    peak = np.abs(y).max()
    return y / peak * 0.89 if peak > 0.89 else y


def before(base):
    t = new(17)
    for name, gain in (('ambience', 0.28), ('score', 0.22)):
        bed(t, os.path.join(base, name + '.mp3'), 0, 17, gain)
    put(t, os.path.join(base, 'place.mp3'), 1.5, 0.55)
    put(t, os.path.join(base, 'capture.mp3'), 3.0, 0.85); put(t, os.path.join(base, 'cry_bp.mp3'), 3.07, 0.72)
    put(t, os.path.join(base, 'check.mp3'), 6.0, 0.55)
    put(t, os.path.join(base, 'capture.mp3'), 8.5, 0.85); put(t, os.path.join(base, 'cry_wq.mp3'), 8.57, 0.89)
    put(t, os.path.join(base, 'fanfare.mp3'), 11.0, 0.7)
    return t, [(0, 17, 'BEFORE  -  the match as it sounds today'),
               (1.2, 5.5, 'a move, a capture and a scream'), (5.8, 8.2, 'check'), (8.3, 10.8, 'another capture'),
               (10.9, 17, 'the end of the game')]


def steps(track, timbre, at, count, gap=0.42, gain=0.8):
    for k in range(count):
        put(track, g(f'steps_{timbre}_{k % 4 + 1}'), at + k * gap, G['step'] * gain, pan=-0.2 + 0.4 * k / max(1, count - 1))


def capture(sfx, wet, at, plea, death, weapon, heavy=False, approach=1.45, pan=0.0, spell=False):
    """One capture as the engine plays it: the plea starts with the charge, the blow waits for its last word."""
    hold = make.load_takes()[plea]['hold']
    blow = at + min(max(approach, hold - 0.35) + 0.35, approach + 0.35 + 1.1)
    put(sfx, g(plea), at, G['plea'], pan * 0.7, until=blow); put(wet, g(plea), at, G['plea'] * 0.14, pan * 0.7, until=blow)
    if spell:
        put(sfx, g('spell_charge'), blow - 1.5, G['spell']); put(sfx, g('spell_cast'), blow - 0.35, G['spell'])
        put(sfx, g('spell_impact'), blow, G['spell']); put(wet, g('spell_impact'), blow, G['spell'] * 0.15)
    else:
        if weapon in ('hit_n', 'hit_r', 'hit_k'):
            put(sfx, g('whoosh_heavy' if weapon != 'hit_n' else 'whoosh_light'), blow - 0.25, G['whoosh'])
        put(sfx, g(weapon), blow, G['strike'], pan * 0.55)
        if weapon in ('hit_r', 'hit_k'): put(sfx, g('slam'), blow, G['slam'])
    put(sfx, g(death), blow + 0.08, G['death'], pan * 0.7); put(wet, g(death), blow + 0.08, G['death'] * 0.2)
    put(sfx, g('fall_heavy' if heavy else 'fall_light'), blow + 0.1, G['fall'])
    put(sfx, g('soul_release'), blow + 1.4, G['soul'], pan * 0.6); put(wet, g('soul_release'), blow + 1.4, 0.45)
    return blow


def after():
    T = 70
    music, sfx, wet = new(T), new(T), new(T)
    souls = [(0, 0), (16, 0), (19, 0.3), (24, 0.45), (33, 0.6), (43, 0.85), (52, 1.0), (56, 0)]
    bed(music, g('bed_hall'), 0, T, 1.2); bed(music, g('bed_dirge'), 0, T, 1.0, ramp=[(0, 1), (34, 1), (36, 0.6), (49, 0.6), (52, 0.45), (T, 0.45)])
    bed(music, g('bed_heart'), 0, T, 0, ramp=[(0, 0.25), (34, 0.25), (36, 1.6), (45, 1.6), (47, 0.5), (50, 0.5), (53, 0), (T, 0)])
    bed(music, g('bed_souls'), 0, T, 0, ramp=[(a, b * 1.7) for a, b in souls])
    put(sfx, g('start_toll'), 0.3, G['toll']); put(wet, g('start_toll'), 0.3, G['toll'] * 0.3)
    put(sfx, g('start_a'), 2.5, G['start'], 0.3); put(wet, g('start_a'), 2.5, G['start'] * 0.9, 0.3)
    steps(sfx, 'scuff', 6.0, 6); put(sfx, g('settle_a'), 8.6, G['settle'])
    steps(sfx, 'leather', 10.0, 5); put(sfx, g('settle_b'), 12.2, G['settle'])
    steps(sfx, 'scuff', 14.0, 3)
    b1 = capture(sfx, wet, 14.0, 'sun_p1_a', 'sun_p1_death', 'hit_p', pan=0.2)
    b2 = capture(sfx, wet, 20.5, 'ivory_p2_c', 'ivory_p2_death', None, spell=True, approach=1.6, pan=-0.3)
    put(sfx, g('ghost_a'), 26.6, G['whisper'] * 0.8, 0.7); put(wet, g('ghost_a'), 26.6, G['whisper'], 0.7)
    steps(sfx, 'leather', 28.0, 2, gap=0.3)
    b3 = capture(sfx, wet, 28.0, 'sun_n_b', 'sun_n_death', 'hit_n', approach=1.2, pan=0.4)
    put(sfx, g('check_toll'), 34.5, G['toll']); put(wet, g('check_toll'), 34.5, G['toll'] * 0.3)
    put(sfx, g('ivory_k_check_a'), 35.4, G['check'], -0.2); put(wet, g('ivory_k_check_a'), 35.4, G['check'] * 0.25)
    steps(sfx, 'plate', 38.5, 3, gap=0.5)
    b4 = capture(sfx, wet, 38.5, 'sun_r_b', 'sun_r_death', 'hit_r', heavy=True, approach=1.7, pan=-0.1)
    put(sfx, g('ghost_b'), 45.2, G['whisper'] * 0.8, -0.6); put(wet, g('ghost_b'), 45.2, G['whisper'], -0.6)
    put(sfx, g('ghost_g'), 48.0, G['whisper'] * 0.8, 0.5); put(wet, g('ghost_g'), 48.0, G['whisper'], 0.5)
    put(sfx, g('mate_toll'), 51.0, G['toll'] * 1.1); put(wet, g('mate_toll'), 51.0, G['toll'] * 0.33)
    put(sfx, g('sun_k_defeat_a'), 52.5, G['mate']); put(wet, g('sun_k_defeat_a'), 52.5, G['mate'] * 0.3)
    put(music, g('sting_win'), 57.2, 2.0)
    wet = reverb(wet)
    track = music * MUSIC * MASTER + (sfx + wet * 0.55) * SFX * MASTER
    caps = [(0, 5.5, 'AFTER  -  a game begins: the bell, and the board whispers "It begins again"'),
            (5.8, 13.8, 'pieces walk on stone; the hall and the dirge beneath'),
            (13.9, b1 + 2.6, 'the first to die always wakes: "What? No, no, I don\'t want to die!" - the blow cuts it off'),
            (b1 + 2.6, 26.4, 'the sorceress gathers fire while her victim begs; its soul leaves the board'),
            (26.5, 28.0, 'the fallen begin to whisper in the hall'),
            (28.0, 34.3, 'a rider cuts down a rider'),
            (34.4, 38.4, 'check: the bell, the heartbeat, and the king - "They\'re coming for me..."'),
            (38.5, 45.0, '"Who moves me? Who moves me?!" - the hammer falls'),
            (45.1, 50.9, 'the dead grow louder as the board empties: "Who moves us?" "We were people once."'),
            (51.0, 57.0, 'checkmate: the funeral bell, and the beaten king yields'), (57.1, T, 'the closing cue')]
    return track, caps


def reverb(wet):
    from scipy.signal import oaconvolve      # overlap-add: the same result as one big FFT, in a fraction of the memory
    ir = make.hall_ir(SR).astype(np.float32)
    return np.stack([oaconvolve(wet[:, k], ir[:, k])[:len(wet)] for k in range(2)], axis=1).astype(np.float32)


def voices():
    picks = [('ivory_p1_b', 'ivory_p1_death', 'hit_p', 'Aethelgard footsoldier'), ('sun_p2_c', 'sun_p2_death', 'hit_p', 'Solforiz footsoldier'),
             ('ivory_n_a', 'ivory_n_death', 'hit_n', 'Aethelgard knight'), ('sun_n_c', 'sun_n_death', 'hit_n', 'Solforiz knight'),
             ('ivory_b_b', 'ivory_b_death', None, 'Aethelgard bishop'), ('sun_b_c', 'sun_b_death', None, 'Solforiz bishop'),
             ('ivory_r_a', 'ivory_r_death', 'hit_r', 'Aethelgard rook'), ('sun_r_c', 'sun_r_death', 'hit_r', 'Solforiz rook'),
             ('ivory_q_b', 'ivory_q_death', None, 'Aethelgard queen'), ('sun_q_a', 'sun_q_death', None, 'Solforiz queen')]
    takes = make.load_takes()
    T = sum(takes[p]['hold'] + 2.6 for p, *_ in picks) + 16
    sfx, wet, music = new(T), new(T), new(T)
    bed(music, g('bed_hall'), 0, T, 1.2)
    caps, at = [(0, 3.5, 'THE VOICES OF THE BOARD  -  one plea for each army and rank')], 3.5
    for plea, death, weapon, who in picks:
        blow = capture(sfx, wet, at, plea, death, weapon, heavy=plea[2] in 'rq', approach=0.2, spell=weapon is None)
        caps.append((at, blow + 2.3, f'{who}: "{make.plan_text(plea)}"'))
        at = blow + 2.3
    for line, who in (('sun_k_check_b', 'Solforiz king, in check'), ('ivory_k_defeat_a', 'Aethelgard king, checkmated')):
        put(sfx, g(line), at, G['mate']); put(wet, g(line), at, 0.3)
        caps.append((at, at + takes[line]['dur'] + 0.8, f'{who}: "{make.plan_text(line)}"')); at += takes[line]['dur'] + 1.2
    wet = reverb(wet)
    return music * MUSIC * MASTER + (sfx + wet * 0.55) * SFX * MASTER, caps, at + 1


def esc(s):
    return s.replace('\\', '\\\\').replace("'", '’').replace(':', '\\:').replace(',', '\\,').replace('%', '\\%')


WOUND_IR = None


def wound_reverb(wet):
    """The wounds' own hall (audioManager WOUND_HALL): longer, darker and later than the voices'."""
    from scipy.signal import oaconvolve
    global WOUND_IR
    if WOUND_IR is None:
        WOUND_IR = make.hall_ir(SR, seconds=3.8, seed=11).astype(np.float32)
        WOUND_IR[: int(0.045 * SR)] = 0
    return np.stack([oaconvolve(wet[:, k], WOUND_IR[:, k])[:len(wet)] for k in range(2)], axis=1).astype(np.float32)


SIDE_COLOUR = {'w': '0x9cc4ff', 'b': '0xff9384', None: '0xa59c8a'}


def film(track, captions, notes, acts, out, title='CROWNFALL  -  THE PIECES SPEAK', abr='192k', crf=28, mono=False, fps=24):
    """Writes the track with its subtitles (speaker over line, as the match shows them), notes above, act titles."""
    import textwrap
    dur = len(track) / SR
    draw = [f"drawtext=fontfile='{FONT}':text='{esc(title)}':fontcolor=0x6f6046:fontsize=22:x=(w-text_w)/2:y=h*0.05"]
    for a in acts:
        draw.append(f"drawtext=fontfile='{FONT}':text='{esc(a['text'])}':fontcolor=0xd9b77a:fontsize=34:x=(w-text_w)/2:y=h*0.30:"
                    f"enable='between(t,{a['from']:.2f},{a['from'] + 3.2:.2f})'")
    for n in notes:
        for k, row in enumerate(textwrap.wrap(n['text'], 70)):
            draw.append(f"drawtext=fontfile='{FONT}':text='{esc(row)}':fontcolor=0xbdb4a2:fontsize=24:x=(w-text_w)/2:y=h*0.13+{k * 32}:"
                        f"enable='between(t,{n['from']:.2f},{n['to']:.2f})'")
    for c in captions:
        on = f"enable='between(t,{c['from']:.2f},{c['to']:.2f})'"
        if c['speaker']:
            draw.append(f"drawtext=fontfile='{FONT}':text='{esc(c['speaker'].upper())}':fontcolor={SIDE_COLOUR[c.get('side')]}:fontsize=20:"
                        f"x=(w-text_w)/2:y=h*0.76:box=1:boxcolor=0x100f0d@0.85:boxborderw=8:{on}")
        draw.append(f"drawtext=fontfile='{FONT}':text='{esc(c['text'])}':fontcolor=0xf1e8d4:fontsize=32:x=(w-text_w)/2:y=h*0.81:"
                    f"box=1:boxcolor=0x100f0d@0.85:boxborderw=10:{on}")
    graph = (f"[1:a]showwaves=s=1100x140:mode=cline:rate={fps}:scale=sqrt:colors=0x7a6640[wave];"
             f"[0:v][wave]overlay=(W-w)/2:(H-h)/2-10,{','.join(draw)}[v]")
    os.makedirs(os.path.join(make.WORK, 'reel'), exist_ok=True)
    script = os.path.join(make.WORK, 'reel', 'graph.txt'); open(script, 'w').write(graph)
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', f'color=c=0x0d0b0a:s=1280x720:r={fps}:d={dur:.2f}',
                    '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-filter_complex_script', script, *(['-ac', '1'] if mono else []), '-map', '[v]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', str(crf),
                    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', abr, '-shortest', '-movflags', '+faststart', out], input=pcm(track), check=True)
    print(out, f'{dur:.1f} s')


def game(timeline, out):
    """A scripted game, from tools/reel-game.ts's timeline, at the mixer's gains (Master 65, Music 35, Effects 70)."""
    tl = json.load(open(timeline))
    T = tl['duration']
    music, sfx, wet, wound, dead = new(T), new(T), new(T), new(T), new(T)
    bed(music, g('bed_hall'), 0, T, 1.2); bed(music, g('bed_dirge'), 0, T, 1.0)
    for e in tl['events']:
        at, until = e['t'], e.get('until')
        target = music if e['clip'].startswith('sting_') else sfx
        # an event may carry the mixer's low-pass (a shade's dry sound and its send) and go to the dead's hall
        put(target, g(e['clip']), at, e['gain'], e['pan'], until=until, lowpass=e.get('lowpass'))
        if e.get('send'):
            hall = {'wound': wound, 'shade': dead}.get(e.get('hall'), wet)
            put(hall, g(e['clip']), at, e['gain'] * e['send'], e['pan'], until=until, lowpass=e.get('lowpass'))
    track = music * MUSIC * MASTER + (sfx + reverb(wet) * 0.55 + wound_reverb(wound) * 0.8 + (shade_reverb(dead) if np.any(dead) else 0)) * SFX * MASTER
    film(level(track), tl['captions'], tl['notes'], tl['acts'], out)


KINGDOM_NAME = {'ivory': 'Aethelgard', 'sun': 'Solforiz', 'empire': 'Korvenia', 'kwind': 'Kwind-09'}
RANK_NAME = {'p1': 'Pawn', 'p2': 'Pawn', 'n': 'Knight', 'b': 'Bishop', 'r': 'Rook', 'q': 'Queen', 'k': 'King'}
SIDE_OF = {'ivory': 'w', 'empire': 'w', 'sun': 'b', 'kwind': 'b'}
EVENT_NOTE = {'moved': 'lifted by the unseen hand', 'advance': 'walked toward the enemy', 'retreat': 'pulled back', 'danger': 'set where it can be taken',
              'threat': 'an enemy move has it in reach', 'escape': 'out of reach again', 'companion': 'a comrade who fought beside it falls',
              'stranger': 'a soldier it barely knew falls', 'veteran': 'one the whole army knew falls', 'royal': 'the queen, or the king\'s last guard, falls',
              'killer': 'after its own kill', 'avenged': 'it has taken its comrade\'s killer', 'grave': 'set where a comrade just died',
              'king': 'set beside the enemy king', 'promote': 'a footsoldier\'s last step', 'promoted': 'remade, in its new voice',
              'castle': 'castling', 'murmur': 'a game begins', 'idle': 'a long silence', 'despair': 'the king is beaten',
              'victory': 'the enemy king is beaten', 'plea': 'woken under its killer', 'death': 'the blow lands', 'check': 'the king in check',
              'mate': 'checkmated: he yields'}


def voices_of(kingdom, out):
    """Every line of one kingdom's cast in context: over the hall, in the voices' hall, each subtitled as the match
    shows it, voice by voice and event by event, the reactions first, then the pleas and cries and the king's lines."""
    p = make.plan(); takes = make.load_takes()
    order = {k: i for i, k in enumerate(EVENT_NOTE)}
    lines = [l for l in p['lines'] if l['id'].startswith(kingdom + '_')]
    slot_order = ['p1', 'p2', 'n', 'b', 'r', 'q', 'k']
    lines.sort(key=lambda l: (slot_order.index(l['id'].split('_')[1]), 0 if l['role'] == 'bark' else 1,
                              order.get(l.get('event') or l['role'], 99), l['id']))
    T = sum(takes[l['id']]['dur'] + 1.1 for l in lines) + 8
    sfx, wet, music = new(T), new(T), new(T)
    bed(music, g('bed_hall'), 0, T, 1.2)
    caps, notes, at = [], [], 4.0
    acts = [{'from': 0.3, 'text': f'THE VOICES OF {KINGDOM_NAME[kingdom].upper()}  -  every line, in the hall'}]
    gain = dict(G, bark=0.9, mate=1.05)
    for l in lines:
        slot = l['id'].split('_')[1]
        role = l['role']
        kind = l.get('event') or role
        if kind in ('moved', 'advance', 'retreat'):
            put(sfx, g('trance_pull_1'), at - 0.5, 0.55, 0.0)
        put(sfx, g(l['id']), at, gain['bark' if role == 'bark' else role], 0.0)
        put(wet, g(l['id']), at, gain['bark' if role == 'bark' else role] * (0.2 if role == 'death' else 0.14))
        dur = takes[l['id']]['dur']
        if l['text']:
            caps.append({'from': at, 'to': at + max(1.6, (takes[l['id']].get('hold') or dur) + 0.6), 'speaker': f"{KINGDOM_NAME[kingdom]} {RANK_NAME[slot]}",
                         'side': SIDE_OF[kingdom], 'text': l['text']})
        notes.append({'from': at - 0.4, 'to': at + dur + 0.6, 'text': f"{RANK_NAME[slot].lower()} ({p['voices'][l['voice']]['name']}"
                      f"{', ' + p['voices'][l['voice']]['fx'] if p['voices'][l['voice']].get('fx') else ''}): {EVENT_NOTE.get(kind, kind)}  [{l['id']}]"})
        at += dur + 1.1
    track = music * MUSIC * MASTER + (sfx + reverb(wet) * 0.55) * SFX * MASTER
    film(level(track[:int((at + 2) * SR)]), caps, notes, acts, out, title=f'CROWNFALL  -  {KINGDOM_NAME[kingdom].upper()}')


# How the mixer places the npc lines (web/src/audio/audioManager.ts, npc-brain's GAIN.shade/inner/npc, SHADE_SEND,
# SHADE_LOWPASS, SHADE_HALL): the dead far and low in their own dark hall, low-passed; a carried piece's inner voice a
# little under its talk, close and nearly dry; the rest as close and as loud as a bark. (gain, hall, send, lowpass, pan)
NPC_MIX = {'shade': (0.42, 'shade', 1.1, 1800, 0.8), 'inner': (0.75, 'voice', 0.04, None, 0.35), 'spoken': (0.9, 'voice', 0.14, None, 0.7)}
SHADE_HALL = dict(seconds=5.6, predelay=0.08, open=0.12, close=0.025, air=0.02, wet=0.9)
NPC_ORDER = ['shade', 'haunted', 'trance', 'hand', 'talk', 'resume', 'moved', 'gossip', 'enemy']
NPC_NOTE = {'shade': {'grave': 'the dead, from the square it fell on', 'killer': 'the dead, to the piece that killed it',
                      'drift': 'the dead, drifting through the hall between moves'},
            'haunted': 'a living piece hears the dead', 'trance': 'its inner voice as the hand carries it',
            'hand': {'trust': 'to the hand that has kept them alive', 'dread': 'to the hand that throws them away',
                     'putback': 'picked up, and set back down'},
            'resume': 'picking a conversation back up', 'moved': {'afraid': 'lifted, afraid', 'resolute': 'lifted, resolute'},
            'gossip': 'talk of a death: '}
ABOUT_NAME = {'p': 'a footsoldier', 'n': 'a knight', 'b': 'a bishop', 'r': 'a rook', 'q': 'a queen', 'veteran': 'a veteran', 'check': 'the king in check'}
SHADE_IR = None


def shade_reverb(wet):
    """The dead's hall (audioManager SHADE_HALL: hallImpulse's recipe, normalized as a ConvolverNode normalizes its
    buffer, 10^(-58/20) over its RMS), returned at its wet level."""
    from scipy.signal import oaconvolve
    global SHADE_IR
    if SHADE_IR is None:
        h = SHADE_HALL; rng = np.random.default_rng(5); n = int(SR * h['seconds']); t = np.arange(n) / n
        ir = np.zeros((n, 2))
        for c in range(2):
            white = (rng.random(n) * 2 - 1) * np.exp(-6.9 * t); k = h['open'] - (h['open'] - h['close']) * t; low = 0.0
            for i in range(int(SR * h['predelay']), n):
                low += k[i] * (white[i] - low); ir[i, c] = low * 0.6 + white[i] * h['air'] * (1 - t[i])
        SHADE_IR = (ir * 10 ** (-58 / 20) / np.sqrt(np.mean(ir ** 2))).astype(np.float32)
    return np.stack([oaconvolve(wet[:, k], SHADE_IR[:, k])[:len(wet)] for k in range(2)], axis=1).astype(np.float32) * SHADE_HALL['wet']


# A short reel's share of each group (`npc <kingdom> <out> short`): a beat is a line, a conversation or an exchange.
SHORT = {'shade': 4, 'haunted': 2, 'trance': 2, 'hand': 3, 'talk': 2, 'resume': 1, 'moved': 2, 'gossip': 1, 'enemy': 1}


def npc_of(kingdom, out, short=False):
    """Every recorded npc line of one kingdom (or, short, a few of each kind), in context: over the hall and (for the
    dead) the fallen's bed."""
    p = make.plan(); takes = make.load_takes()
    lines = [l for l in p['lines'] if l['role'] == 'npc' and l['id'] in takes]
    mine = [l for l in lines if l['voice'].startswith(kingdom + '.')]
    slot_order = ['p1', 'p2', 'n', 'b', 'r', 'q', 'k']
    nxt = KINGDOMS_ORDER[(KINGDOMS_ORDER.index(kingdom) + 1) % 4]
    def group(l):
        if l['event'] == 'talk':
            return 'enemy' if l['talk']['kind'] == 'enemies' else 'talk'
        return l['event']
    # the running order: (group, [(line, pan), ...]) beats; a conversation or an enemy exchange is one beat
    beats = []
    for kind in NPC_ORDER:
        if kind == 'talk':
            ex = {}
            for l in mine:
                if group(l) == 'talk': ex.setdefault(l['talk']['exchange'], []).append(l)
            for name, steps in ex.items():
                steps.sort(key=lambda l: l['talk']['step'])
                first = steps[0]['voice']
                beats.append((kind, [(l, -0.45 if l['voice'] == first else 0.45) for l in steps]))
        elif kind == 'enemy':
            byname = {}
            for l in lines:
                if group(l) == 'enemy': byname.setdefault((l['talk']['exchange'], l['voice'].split('.')[0], l['talk']['step']), l)
            for (name, k, step), l in sorted(byname.items()):
                if k != kingdom or step != 1: continue
                reply = byname.get((name, nxt, 2))
                beats.append((kind, [(l, -0.45)] + ([(reply, 0.45)] if reply else [])))
                opener = byname.get((name, nxt, 1)); mine2 = byname.get((name, kingdom, 2))
                if opener and mine2: beats.append((kind, [(opener, -0.45), (mine2, 0.45)]))
        else:
            for l in sorted((l for l in mine if group(l) == kind), key=lambda l: (slot_order.index(l['voice'].split('.')[1]), l['id'])):
                beats.append((kind, [(l, 0.0)]))
    if short:
        # a few of each kind, spread evenly over the group (so over the parts); the dead: a grave, a killer and a drift
        # from three different parts, and one more grave
        dead = {('p1', 'grave'), ('n', 'killer'), ('q', 'drift'), ('r', 'grave')}
        kept = []
        for grp in NPC_ORDER:
            these = [b for g_, b in beats if g_ == grp]
            if grp == 'shade':
                kept += [(grp, b) for b in these if (b[0][0]['voice'].split('.')[1], b[0][0]['ctx']) in dead]
            elif these:
                n = min(len(these), SHORT[grp])
                kept += [(grp, these[round(i * (len(these) - 1) / max(1, n - 1))]) for i in range(n)]
        beats = kept
    T = sum(sum(takes[l['id']]['dur'] + 0.35 for l, _ in b) + 0.9 for _, b in beats) + 12
    sfx, wet, dead, music = new(T), new(T), new(T), new(T)
    bed(music, g('bed_hall'), 0, T, 1.2)
    caps, notes, acts, at, last = [], [], [{'from': 0.3, 'text': f"THE PEOPLE OF {KINGDOM_NAME[kingdom].upper()}  -  {'a few of each kind' if short else 'every line'}"}], 4.0, None
    souls = []
    for grp, beat in beats:
        if grp != last:
            acts.append({'from': at, 'text': {'shade': 'THE DEAD', 'haunted': 'THE HAUNTED', 'trance': 'CARRIED', 'hand': 'THE HAND',
                                              'talk': 'COMRADES', 'resume': 'AS I WAS SAYING', 'moved': 'MOODS', 'gossip': 'GOSSIP',
                                              'enemy': 'ENEMIES'}[grp]})
            at += 2.6 if last else 0; last = grp
        if grp == 'shade': souls.append(at)
        for l, pan in beat:
            ev = l['event']; t = takes[l['id']]
            mix = 'shade' if ev == 'shade' else 'inner' if ev == 'trance' else 'spoken'
            gain, hall, send, lowpass, spread = NPC_MIX[mix]
            if ev == 'trance' or (ev == 'moved'):
                put(sfx, g('trance_pull_1'), at - 0.5, 0.55, pan)
            put(sfx, g(l['id']), at, gain, pan * spread, lowpass=lowpass)
            put(dead if hall == 'shade' else wet, g(l['id']), at, gain * send, pan * spread, lowpass=lowpass)
            k, slot = l['voice'].split('.')
            who = f"{'Fallen ' if ev == 'shade' else ''}{KINGDOM_NAME[k]} {RANK_NAME[slot]}"
            caps.append({'from': at, 'to': at + max(1.6, (t.get('hold') or t['dur']) + 0.6), 'speaker': who,
                         'side': None if ev == 'shade' else SIDE_OF[k], 'text': l['text']})
            what = NPC_NOTE.get(ev, '')
            what = what.get(l.get('ctx') or l.get('mood'), '') if isinstance(what, dict) else what
            if ev == 'gossip': what += ABOUT_NAME.get(l.get('about'), '')
            if ev == 'talk': what = (f"{l['talk']['kind']}: {l['talk']['exchange']}, step {l['talk']['step']} ({l['talk']['when']})")
            vc = p['voices'][l['voice']]
            notes.append({'from': at - 0.3, 'to': at + t['dur'] + 0.3, 'text': f"{RANK_NAME[slot].lower()} ({vc['name']}{', ' + vc['fx'] if vc.get('fx') else ''}"
                          f"{', shade' if ev == 'shade' else ''}): {what}  [{l['id']}]"})
            at += t['dur'] + 0.35
        at += 0.9
    if souls:
        bed(music, g('bed_souls'), 0, T, 0, ramp=[(0, 0), (souls[0] - 1, 0), (souls[0] + 2, 1.0), (souls[-1] + 4, 1.0), (souls[-1] + 7, 0), (T, 0)])
    track = music * MUSIC * MASTER + (sfx + reverb(wet) * 0.55 + shade_reverb(dead)) * SFX * MASTER
    film(level(track[:int((at + 2) * SR)]), caps, notes, acts, out, title=f'CROWNFALL  -  {KINGDOM_NAME[kingdom].upper()}: ITS PEOPLE',
         abr='96k', crf=34, mono=True, fps=12)


KINGDOMS_ORDER = ['ivory', 'sun', 'empire', 'kwind']


def main():
    if sys.argv[1] == 'npc':
        return npc_of(sys.argv[2], sys.argv[3], short=len(sys.argv) > 4 and sys.argv[4] == 'short')
    if sys.argv[1] == 'game':
        return game(sys.argv[2], sys.argv[3])
    if sys.argv[1] == 'voices':
        return voices_of(sys.argv[2], sys.argv[3])
    base, out = sys.argv[1], sys.argv[2]
    b, bc = before(base)
    a, ac = after()
    v, vc, vlen = voices()
    v = v[:int(vlen * SR)]
    gap = new(1.5)
    parts = [level(b), gap, level(a), gap, level(v)]
    offsets = np.cumsum([0] + [len(p) / SR for p in parts])
    caps = [(s + offsets[0], e + offsets[0], c) for s, e, c in bc] + [(s + offsets[2], e + offsets[2], c) for s, e, c in ac] + \
           [(s + offsets[4], e + offsets[4], c) for s, e, c in vc]
    track = np.concatenate(parts)
    wav = os.path.join(make.WORK, 'reel', 'reel.wav'); make.write_wav(wav, SR, track)
    dur = len(track) / SR
    import textwrap
    draw = []
    for s, e, c in caps:
        head = c.split('  -  ')[0].isupper()
        rows = textwrap.wrap(c, 64)
        for k, row in enumerate(rows):
            y = f'h*0.20+{k * 40}' if head else f'h*0.70+{k * 40}'
            draw.append(f"drawtext=fontfile='{FONT}':text='{esc(row)}':fontcolor={'0xd9b77a' if head else 'white'}:fontsize={30 if head else 28}:"
                        f"x=(w-text_w)/2:y={y}:enable='between(t,{s:.2f},{e:.2f})'")
    title = f"drawtext=fontfile='{FONT}':text='CROWNFALL  -  THE KING\u2019S GAMBIT':fontcolor=0x6f6046:fontsize=22:x=(w-text_w)/2:y=h*0.08"
    graph = (f"[1:a]showwaves=s=1100x180:mode=cline:rate=24:scale=sqrt:colors=0x7a6640[wave];"
             f"[0:v][wave]overlay=(W-w)/2:(H-h)/2-20,{','.join([title] + draw)}[v]")
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', f'color=c=0x0d0b0a:s=1280x720:r=24:d={dur:.2f}',
                    '-i', wav, '-filter_complex', graph, '-map', '[v]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '28',
                    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], check=True)
    print(out, f'{dur:.1f} s')


if __name__ == '__main__':
    main()
