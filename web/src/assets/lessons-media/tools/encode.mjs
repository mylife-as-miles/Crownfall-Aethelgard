// Encodes a recorded clip: frames (25 a second) -> a looping 854x480 WebM (VP9, muted) whose last half second fades
// back into its first frame, with a soft vignette; and its WebP poster. Deletes the frames once both are written.
// Usage: node encode.mjs <name> [crf]
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, statSync, mkdirSync } from 'node:fs';
const MEDIA = '/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/lessons-ui/media';
const OUT = process.env.OUT ?? '/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/game-lessons-wt/web/src/assets/lessons-media';
const name = process.argv[2];
let crf = Number(process.argv[3] ?? 38);
const dir = `${MEDIA}/frames/${name}`;
const meta = JSON.parse(readFileSync(`${dir}/meta.json`, 'utf8'));
mkdirSync(OUT, { recursive: true });
const FPS = 25, FADE = 12; // frames
const n = meta.frames;
const look = 'scale=854:480:flags=lanczos,vignette=angle=0.42:mode=forward,format=yuv420p';
const filter = `[0]split[a][b];[b]trim=end_frame=1,loop=loop=${FADE}:size=1,setpts=N/${FPS}/TB[first];[a]setpts=N/${FPS}/TB[main];[main][first]xfade=transition=fade:duration=${FADE / FPS}:offset=${(n - FADE) / FPS},trim=end_frame=${n},${look}[v]`;
const webm = `${OUT}/${name}.webm`, webp = `${OUT}/${name}.webp`;
for (let attempt = 0; attempt < 5; attempt++) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/f%04d.jpg`, '-filter_complex', filter, '-map', '[v]', '-an',
    '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(crf), '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', '-g', String(n), '-pass', '1', '-f', 'webm', '/dev/null'], { cwd: MEDIA });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/f%04d.jpg`, '-filter_complex', filter, '-map', '[v]', '-an',
    '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(crf), '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', '-g', String(n), '-pass', '2', '-metadata', 'title=', webm], { cwd: MEDIA });
  if (statSync(webm).size <= 560 * 1024) break;
  crf += 4;
}
const frame = `${dir}/f${String(meta.poster).padStart(4, '0')}.jpg`;
for (const q of [82, 74, 66, 58, 50]) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', frame, '-vf', 'scale=854:480:flags=lanczos,vignette=angle=0.42', '-c:v', 'libwebp', '-quality', String(q), '-compression_level', '6', webp]);
  if (statSync(webp).size <= 56 * 1024) break;
}
console.log(name, 'crf', crf, 'webm', Math.round(statSync(webm).size / 1024), 'KB', 'poster', Math.round(statSync(webp).size / 1024), 'KB', 'frames', n);
if (!process.env.KEEP) rmSync(dir, { recursive: true, force: true });
rmSync(`${MEDIA}/ffmpeg2pass-0.log`, { force: true });
