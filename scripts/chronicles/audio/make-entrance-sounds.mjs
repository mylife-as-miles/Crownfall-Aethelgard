// The Chronicles Library's sounds, its entrance and its books (shared/chronicles/encyclopedia/entrance-cues.ts): cut, layered, pitched
// down, levelled and encoded from Kenney's "RPG Audio" pack (CC0 1.0), taken from Patch's toolbox
// (patch/kenney-rpg-audio). Writes main game/public/audio/chronicles/*.mp3 and their provenance.json.
//
//   node scripts/chronicles/audio/make-entrance-sounds.mjs [<folder holding the pack's .ogg files>]
//
// Without a folder, each source is fetched by its SHA-256 from Patch's asset store (the pack's Git LFS objects).
// Either way every source is checked against the SHA-256 below before it is used. Needs ffmpeg with libmp3lame
// and libsoxr. The room tone, the air and the reverb are synthesized at run time (entrance-sound.ts), not here.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const out = join(root, 'main game/public/audio/chronicles');
const PACK = {
  name: 'RPG Audio', maker: 'Kenney (kenney.nl)', url: 'https://kenney.nl/assets/rpg-audio',
  toolbox: 'patch/kenney-rpg-audio', repository: 'https://git.patch.gg/patch/kenney-rpg-audio.git',
  commit: 'cc5bfa66af4c136d67a003ef82f3596359f3934c', tag: 'v1', licence: 'CC0 1.0 Universal',
  licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
};
const SOURCES = {
  'creak1.ogg': '8a346186fd297254248cab8e8117060a52a5cf2a84f603153a762108550ea95e',
  'creak2.ogg': '8a990afdc03aebb91d528f5385e2f95582dbfa8e2c12c71098ab01be9142294a',
  'creak3.ogg': 'f9638787f95004b9d2d06f8eff8e99d4e594c21b51947daf562856fbcec905d1',
  'doorOpen_1.ogg': '4ab93bab96522d8eb109ff96dc57cb6765deb02448fe14c10472084be5bb2a0b',
  'doorOpen_2.ogg': '68962fb0458c9bac59dec3adefa9849703c7c89d34712de03dd0075d095e79e9',
  'doorClose_1.ogg': '834d29c60a8a8bfb50b158cdb6b7dfa8f02812a408a1ee9703d038dfab0b1aeb',
  'doorClose_4.ogg': 'fd21c0e7a9d0317375d2561590f0770dd3380ee35507d064862cb44d6f71595b',
  'metalLatch.ogg': 'ba9ba60b172b3ebc131a940f25793cd2e207aca7af73dc80d637277f060f1708',
  'metalClick.ogg': '9851a69d0c613e13bceef08060ecc4148f098ef487927cbebe270d642398a3b3',
  'bookFlip3.ogg': 'c85db5dceb3f1df073e960630277eaa88a5afda0477c1ddd68dad707621767be',
  'bookPlace2.ogg': '831874e8fd142d4d0a03ff009f1f83966338a7878c0f6f38c613ae5b80dd731e',
  'footstep02.ogg': '2d9575b7dead6e1217ca113991fc5229e9b6d998ea0726ebbb277e7398ab888f',
  'footstep05.ogg': '817957e1f95d97fd36870064c41673895575cde17bccb245f50364c86ed10198',
  'footstep07.ogg': '42924cdbf998d5b3db180a339fd74afc94c570d594a536687e337ef1bdfdb346',
  'footstep08.ogg': '668f14dc1254d0d0f33025e9c7dbcdf2c2f00462ed0e07fb8f099c1d711c1337',
  'bookOpen.ogg': '953390534377222bee89ac8cd9e60a58fdc037c71a4d7c18c43cd647c7f34ba8',
  'bookClose.ogg': '81e976532565f4372abd14e83d2684195fa548d0a28d345de221e56052454f32',
  'bookFlip1.ogg': 'fa81ac2fedc8c641661b87e349630a36c9800e795e0c800e029214efdbe26a7d',
  'bookFlip2.ogg': '3409042acbfaebc24c1a6327dc073e36f9250841712e96c5040da566a97df73c',
  'bookPlace1.ogg': '26f3ce60fbde85b678b0ad7f6624d80535fe540d88232ad1e38e47a96662d977',
  'bookPlace3.ogg': 'b1afa711e1cabfe5b2c56e20e20e0f9d82142d067727447fa992ddc43dbdb06e',
  'cloth3.ogg': 'a48632d17a4f1416541d261a32a31612e01267144c407fa3ecab3ff410f0085b',
  'cloth4.ogg': 'e7ab9a6c4466dea874196c61f59bf1da05cfe58748f42fadd695d441a154a99b',
  'handleSmallLeather.ogg': 'ae3cbf695aa0a8b98b5a80a835be5a3ccbd5446a24db2235cd4c3cd6fc92ed96',
};

/** Loudness every clip is levelled to (EBU R128, measured over four seamless repeats), and the true-peak ceiling. */
const TARGET_LUFS = -20;
const CEILING_DBTP = -1.5;

// Each clip: layers of pack files (mono fold-down, pitched down by `rate` as a slower tape would, delayed by `at`
// ms and set `db` against each other), then one shared finish. `hit` is where the clip's main impact lands, in ms
// after the clip starts once `trim` is cut from its head: the cue sheet aligns that moment with the picture.
const STONE = 'highpass=f=60,lowshelf=f=220:g=2,lowpass=f=6000';
const CLIPS = [
  {
    file: 'latch.mp3', what: 'The latch lifting as the doors begin to open: an iron latch, a little heavier and lower, and its catch clicking free.',
    layers: [{ src: 'metalLatch.ogg', rate: 0.8, at: 0, db: 0 }, { src: 'metalClick.ogg', rate: 0.72, at: 30, db: -9 }],
    finish: 'highpass=f=80,lowshelf=f=300:g=2,lowpass=f=7000', length: 0.62, hit: 56,
  },
  {
    file: 'doors-open.mp3', what: 'The doors swinging in: two door openings pitched down to oak doors of great size, under two long creaks of their hinges, slowed to a groan.',
    layers: [
      { src: 'doorOpen_2.ogg', rate: 0.6, at: 0, db: 0 },
      { src: 'doorOpen_1.ogg', rate: 0.5, at: 20, db: -9 },
      { src: 'creak2.ogg', rate: 0.55, at: 260, db: -4 },
      { src: 'creak1.ogg', rate: 0.5, at: 760, db: -6 },
    ],
    finish: 'highpass=f=38,lowshelf=f=160:g=4,equalizer=f=2600:t=q:w=1.2:g=-3,lowpass=f=5200', length: 2.5, fadeOut: 0.45, hit: 60,
  },
  ...[['footstep02.ogg', 1], ['footstep05.ogg', 2], ['footstep07.ogg', 3], ['footstep08.ogg', 4]].map(([src, n]) => ({
    file: `step-${n}.mp3`, what: 'A footstep on the hall\'s stone floor: a single heel strike, pitched a little lower and darkened.',
    layers: [{ src, rate: 0.88, at: 0, db: 0 }], finish: STONE, length: 0.34, fadeOut: 0.08, hit: 20,
  })),
  {
    file: 'settle.mp3', what: 'The shelf asked for becoming the bookcase: a page settling, then a book set down on its shelf.',
    layers: [{ src: 'bookFlip3.ogg', rate: 0.9, at: 0, db: -7 }, { src: 'bookPlace2.ogg', rate: 0.85, at: 120, db: 0 }],
    finish: 'highpass=f=70,lowshelf=f=200:g=2,lowpass=f=9000', length: 0.6, fadeOut: 0.15, hit: 228,
  },
  {
    file: 'doors-shut.mp3', what: 'The doors closing: the last of their swing on the hinge, then a deep thud as the two leaves meet; two door closings pitched down an octave and layered on their impacts.',
    layers: [
      { src: 'creak3.ogg', rate: 0.55, at: 0, db: -5 },
      { src: 'doorClose_1.ogg', rate: 0.5, at: 124, db: 0 },
      { src: 'doorClose_4.ogg', rate: 0.6, at: 211, db: -3 },
    ],
    trim: 124, finish: 'highpass=f=32,lowshelf=f=110:g=6,equalizer=f=2200:t=q:w=1:g=-4,lowpass=f=4200', length: 1.45, fadeOut: 0.5, hit: 424,
  },
  // ---- In the library: books taken, opened and put back, and pages turning somewhere in the hall.
  {
    file: 'book-take.mp3', what: 'A book drawn from its shelf: its leather sliding out between its neighbours, then lifted clear.',
    layers: [{ src: 'cloth3.ogg', rate: 0.85, at: 0, db: 0 }, { src: 'handleSmallLeather.ogg', rate: 0.9, at: 150, db: -5 }],
    finish: 'highpass=f=90,lowshelf=f=220:g=1.5,lowpass=f=8000', length: 0.62, fadeOut: 0.12, hit: 190,
  },
  {
    file: 'book-open.mp3', what: 'A book opened in the hand: the cover parting, then a page settling.',
    layers: [{ src: 'bookOpen.ogg', rate: 0.9, at: 0, db: 0 }, { src: 'bookFlip2.ogg', rate: 0.95, at: 130, db: -5 }],
    finish: 'highpass=f=80,lowpass=f=9500', length: 0.62, fadeOut: 0.15, hit: 66,
  },
  {
    file: 'book-return.mp3', what: 'A book put back: closed, slid in among its neighbours, and set down on the shelf.',
    layers: [{ src: 'bookClose.ogg', rate: 0.92, at: 0, db: -3 }, { src: 'cloth4.ogg', rate: 0.85, at: 110, db: -6 }, { src: 'bookPlace3.ogg', rate: 0.88, at: 300, db: 0 }],
    finish: 'highpass=f=70,lowshelf=f=200:g=2,lowpass=f=9000', length: 0.75, fadeOut: 0.15, hit: 345,
  },
  {
    file: 'page-1.mp3', what: 'A page turned somewhere down the hall, heard from a distance (the hall\'s ambience).',
    layers: [{ src: 'bookFlip1.ogg', rate: 0.85, at: 0, db: 0 }], finish: 'highpass=f=200,lowpass=f=3800', length: 0.9, fadeOut: 0.2, hit: 690,
  },
  {
    file: 'page-2.mp3', what: 'Another page turned at a distance, slower (the hall\'s ambience).',
    layers: [{ src: 'bookFlip2.ogg', rate: 0.8, at: 0, db: 0 }, { src: 'bookPlace1.ogg', rate: 0.7, at: 380, db: -14 }],
    finish: 'highpass=f=200,lowpass=f=3500', length: 0.85, fadeOut: 0.2, hit: 48,
  },
];

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const ffmpeg = (args) => execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
function measure(file) {
  // Integrated loudness over four seamless repeats (a short clip alone is mostly gated out), and the clip's true peak.
  const run = (filter) => execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostdin -i "$0" -af "${filter}" -f null - 2>&1`, file]).toString();
  const loop = run('aloop=loop=3:size=2e6,ebur128=peak=true');
  const once = run('ebur128=peak=true');
  const lufs = Number(/I:\s+(-?[\d.]+) LUFS/.exec(loop.slice(loop.lastIndexOf('Summary')))?.[1]);
  const peak = Number(/Peak:\s+(-?[\d.inf]+) dBFS/.exec(once.slice(once.lastIndexOf('Summary')))?.[1]);
  return { lufs, peak };
}

const given = process.argv[2] ? resolve(process.argv[2]) : null;
const scratch = mkdtempSync(join(tmpdir(), 'entrance-sounds-'));
try {
  const sources = {};
  for (const [name, digest] of Object.entries(SOURCES)) {
    let data;
    if (given) data = readFileSync(join(given, name));
    else {
      const response = await fetch(`https://assets.patchusercontent.com/sha256/${digest}`);
      if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
      data = Buffer.from(await response.arrayBuffer());
    }
    if (sha256(data) !== digest) throw new Error(`${name} is not the pack's file (SHA-256 differs)`);
    sources[name] = join(scratch, name);
    writeFileSync(sources[name], data);
  }
  mkdirSync(out, { recursive: true });
  for (const name of readdirSync(out)) if (name.endsWith('.mp3') && !CLIPS.some((clip) => clip.file === name)) rmSync(join(out, name));
  const records = [];
  for (const clip of CLIPS) {
    const inputs = clip.layers.flatMap((layer) => ['-i', sources[layer.src]]);
    const chains = clip.layers.map((layer, index) =>
      `[${index}:a]pan=mono|c0=0.5*c0+0.5*c1,asetrate=${48000 * layer.rate},aresample=48000:resampler=soxr,afade=t=in:d=0.004,adelay=${layer.at},volume=${layer.db}dB[l${index}]`);
    const mix = `${clip.layers.map((_, index) => `[l${index}]`).join('')}amix=inputs=${clip.layers.length}:normalize=0:duration=longest`;
    const trim = clip.trim ? `,atrim=start=${clip.trim / 1000},asetpts=PTS-STARTPTS` : '';
    const tail = `apad,atrim=end=${clip.length},afade=t=in:d=0.002,afade=t=out:st=${(clip.length - (clip.fadeOut ?? 0.06)).toFixed(3)}:d=${clip.fadeOut ?? 0.06}`;
    const graph = `${chains.join(';')};${mix}${trim},${clip.finish},${tail},aresample=44100:resampler=soxr[out]`;
    const raw = join(scratch, clip.file.replace('.mp3', '.wav'));
    ffmpeg([...inputs, '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_f32le', raw]);
    // Level to the target, kept under the ceiling (no limiter: the transients stay as they were).
    const before = measure(raw);
    const gain = Math.min(TARGET_LUFS - before.lufs, CEILING_DBTP - 0.3 - before.peak);
    const target = join(out, clip.file);
    ffmpeg(['-i', raw, '-af', `volume=${gain.toFixed(2)}dB`, '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', '-id3v2_version', '0', target]);
    const after = measure(target);
    const data = readFileSync(target);
    const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', target]).toString());
    records.push({
      path: `audio/chronicles/${clip.file}`, bytes: data.length, sha256: sha256(data), durationSeconds: Number(seconds.toFixed(3)),
      what: clip.what, hitMs: clip.hit,
      layers: clip.layers.map((layer) => ({ source: layer.src, sourceSha256: SOURCES[layer.src], rate: layer.rate, delayMs: layer.at, gainDb: layer.db })),
      edits: `Folded to mono; each layer pitched down by its rate (resampled, so it also slows), given a 4 ms fade-in, delayed and set against the others; mixed${clip.trim ? `, the first ${clip.trim} ms cut` : ''}; filtered (${clip.finish}); cut to ${clip.length} s with a ${clip.fadeOut ?? 0.06} s fade-out; levelled by ${gain.toFixed(2)} dB; 44.1 kHz mono MP3, 96 kbps CBR (libmp3lame, soxr).`,
      loudnessLufs: after.lufs, peakDbfs: after.peak,
    });
    console.log(`${clip.file}: ${data.length} bytes, ${seconds.toFixed(3)} s, ${after.lufs} LUFS (repeated), peak ${after.peak} dBFS`);
  }
  const provenance = {
    schema: 1,
    note: 'The Chronicles Library\'s sounds: its entrance, its books and its pages (shared/chronicles/encyclopedia/entrance-cues.ts plays them; entrance-sound.ts runs them). Made by scripts/chronicles/audio/make-entrance-sounds.mjs; the Quest copies are mirrored by scripts/sync-menu-assets.mjs. The room tone, the candle crackle, the hover tick, the air through the doors and the hall\'s reverb are synthesized at run time and use no recording.',
    command: 'node scripts/chronicles/audio/make-entrance-sounds.mjs [<folder holding the pack\'s .ogg files>]',
    source: PACK,
    credit: '"RPG Audio" by Kenney (kenney.nl), CC0 1.0. No credit is required; it is given anyway.',
    levelling: `Each clip levelled to ${TARGET_LUFS} LUFS (EBU R128 over four seamless repeats) unless its true peak would pass ${CEILING_DBTP} dBFS; the cue sheet sets the mix.`,
    files: records,
  };
  writeFileSync(join(out, 'provenance.json'), `${JSON.stringify(provenance, null, 2)}\n`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
