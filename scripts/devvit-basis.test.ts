import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';
import { adaptDevvitBasis } from './devvit-basis.ts';

const publicDir = new URL('../main game/public/', import.meta.url);

async function transcode(glue: string, wasm: Buffer, texture: Buffer, allowDynamicCode: boolean) {
  const context = createContext({ wasm, texture, TextDecoder, TextEncoder }, {
    codeGeneration: { strings: allowDynamicCode, wasm: true },
  });
  const pixels = await runInContext(`${glue}
    (async () => {
      const basis = await BASIS({ wasmBinary: new Uint8Array(wasm) });
      basis.initializeBasis();
      const file = new basis.KTX2File(new Uint8Array(texture));
      try {
        if (!file.startTranscoding()) throw new Error('KTX2 initialization failed');
        const rgba32 = 13;
        const dst = new Uint8Array(file.getImageTranscodedSizeInBytes(0, 0, 0, rgba32));
        if (!file.transcodeImage(dst, 0, 0, 0, rgba32, 0, -1, -1)) throw new Error('KTX2 transcoding failed');
        return dst;
      } finally {
        file.close();
        file.delete();
      }
    })();`, context);
  return Buffer.from(pixels);
}

test('Devvit decodes the same texture pixels with dynamic JavaScript blocked', async () => {
  const [original, wasm, texture] = await Promise.all([
    readFile(new URL('decoders/basis/basis_transcoder.js', publicDir), 'utf8'),
    readFile(new URL('decoders/basis/basis_transcoder.wasm', publicDir)),
    readFile(new URL('assets/story/wyrdmark/cathedral/tex/Marble016/rough.ktx2', publicDir)),
  ]);
  const output = await mkdtemp(join(tmpdir(), 'crownfall-basis-'));
  try {
    const paths = ['decoders/basis/basis_transcoder.js', 'gameport-look/basis/basis_transcoder.js', 'assets/basis_transcoder-build.js'];
    for (const path of paths) {
      const file = join(output, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, original);
    }
    await adaptDevvitBasis(output);
    const [adapted, arena, bundled] = await Promise.all(paths.map((path) => readFile(join(output, path), 'utf8')));
    assert.equal(arena, adapted);
    assert.equal(bundled, adapted);
    const expected = await transcode(original, wasm, texture, true);
    assert.ok(expected.length > 0);
    assert.deepEqual(await transcode(adapted, wasm, texture, false), expected);
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});
