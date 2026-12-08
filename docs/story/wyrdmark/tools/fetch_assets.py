#!/usr/bin/env python3
"""Asset intake for the Wyrdmark environment (CC0 only: Poly Haven and ambientCG). Downloads one asset into
main game/public/assets/story/wyrdmark/<group>/ and records its provenance there (source page, author, licence,
URL, SHA-256, changes) in provenance.json and SOURCES.md. Both zone agents use this with their own group."""
import json, os, subprocess, sys, hashlib, zipfile, io, datetime
BASE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..', 'main game', 'public', 'assets', 'story', 'wyrdmark'))
ROOT = BASE; PROV = ''
def use_group(group):
    global ROOT, PROV
    ROOT = os.path.join(BASE, group); PROV = os.path.join(ROOT, 'provenance.json'); os.makedirs(ROOT, exist_ok=True)
def curl(url, out=None):
    cmd = ['curl', '-sS', '-L', '--fail', '-m', '300', url]
    if out: cmd += ['-o', out]; subprocess.run(cmd, check=True); return None
    return subprocess.run(cmd, check=True, capture_output=True).stdout
def sha(path):
    h = hashlib.sha256(); h.update(open(path, 'rb').read()); return h.hexdigest()
def load():
    return json.load(open(PROV)) if os.path.exists(PROV) else {'schema': 1, 'note': 'Every file here is CC0. See SOURCES.md.', 'assets': {}}
def save(p):
    json.dump(p, open(PROV, 'w'), indent=1, sort_keys=True)
    lines = ['# Wyrdmark environment: asset sources', '', 'All files are CC0 1.0 (public domain dedication). Nothing here was produced by a generative service.', '',
             '| Asset | Use | Source page | Author(s) | Licence | Files (SHA-256 in provenance.json) | Changes |', '|---|---|---|---|---|---|---|']
    for k, a in sorted(p['assets'].items()):
        lines.append(f"| {k} | {a['use']} | {a['page']} | {a['authors']} | {a['licence']} | {', '.join(f['path'] for f in a['files'])} | {a['changes']} |")
    open(os.path.join(ROOT, 'SOURCES.md'), 'w').write('\n'.join(lines) + '\n')
def fetch(m, prov):
    aid, kind = m['id'], m['kind']; files = []
    today = datetime.date.today().isoformat()
    if kind in ('ph_tex', 'ph_hdri', 'ph_model'):
        info = json.loads(curl(f'https://api.polyhaven.com/info/{aid}'))
        fj = json.loads(curl(f'https://api.polyhaven.com/files/{aid}'))
        authors = ', '.join(info.get('authors', {}).keys())
        if kind == 'ph_tex':
            d = os.path.join(ROOT, 'tex', aid); os.makedirs(d, exist_ok=True)
            for mp, short in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('arm', 'arm'), ('Displacement', 'disp')):
                if mp not in fj: continue
                r = m['res'] if mp != 'Displacement' else '1k'
                e = fj[mp][r]['jpg']; out = os.path.join(d, f'{short}.jpg'); curl(e['url'], out)
                files.append(dict(path=f'tex/{aid}/{short}.jpg', url=e['url'], sha256=sha(out), bytes=os.path.getsize(out)))
            changes = 'none (renamed: diff/nor/arm/disp.jpg; normal map is the OpenGL variant; arm = AO/roughness/metal packed by Poly Haven)'
        elif kind == 'ph_hdri':
            d = os.path.join(ROOT, 'sky'); os.makedirs(d, exist_ok=True)
            e = fj['hdri'][m['res']]['hdr']; out = os.path.join(d, f'{aid}_{m["res"]}.hdr'); curl(e['url'], out)
            files.append(dict(path=f'sky/{aid}_{m["res"]}.hdr', url=e['url'], sha256=sha(out), bytes=os.path.getsize(out)))
            changes = 'none'
        else:
            d = os.path.join(ROOT, 'models', aid); os.makedirs(d, exist_ok=True)
            g = fj['gltf'][m['res']]['gltf']; out = os.path.join(d, f'{aid}.gltf'); curl(g['url'], out)
            files.append(dict(path=f'models/{aid}/{aid}.gltf', url=g['url'], sha256=sha(out), bytes=os.path.getsize(out)))
            for rel, e in g.get('include', {}).items():
                o2 = os.path.join(d, rel); os.makedirs(os.path.dirname(o2), exist_ok=True); curl(e['url'], o2)
                files.append(dict(path=f'models/{aid}/{rel}', url=e['url'], sha256=sha(o2), bytes=os.path.getsize(o2)))
            changes = m.get('changes', 'none (source glTF as downloaded; decimated runtime copy listed separately when made)')
        prov['assets'][aid] = dict(use=m['use'], page=f'https://polyhaven.com/a/{aid}', authors=authors, licence='CC0 1.0', source='Poly Haven', fetched=today, files=files, changes=changes)
    elif kind == 'acg_tex':
        url = f'https://ambientcg.com/get?file={aid}_{m["res"]}-JPG.zip'
        z = zipfile.ZipFile(io.BytesIO(curl(url)))
        d = os.path.join(ROOT, 'tex', aid); os.makedirs(d, exist_ok=True)
        for n in z.namelist():
            for key, short in (('_Color.', 'diff'), ('_NormalGL.', 'nor'), ('_Roughness.', 'rough')):
                if key in n:
                    out = os.path.join(d, f'{short}.jpg'); open(out, 'wb').write(z.read(n))
                    files.append(dict(path=f'tex/{aid}/{short}.jpg', url=url + '#' + n, sha256=sha(out), bytes=os.path.getsize(out)))
        prov['assets'][aid] = dict(use=m['use'], page=f'https://ambientcg.com/view?id={aid}', authors='Lennart Demes (ambientCG)', licence='CC0 1.0', source='ambientCG', fetched=today, files=files,
                                   changes='extracted Color/NormalGL/Roughness from the 2K-JPG zip, renamed diff/nor/rough.jpg')
    print('fetched', aid, sum(f['bytes'] for f in files) // 1024, 'KB')
if __name__ == '__main__':
    # fetch_assets.py <group: shared|cathedral|graveyard> <kind: ph_tex|ph_hdri|ph_model|acg_tex> <id> <res: 1k|2k|4k, or 2K for acg> "<what it is used for>"
    # fetch_assets.py <group> --sources      rewrites that group's SOURCES.md from its provenance.json
    if len(sys.argv) >= 3 and sys.argv[2] == '--sources':
        use_group(sys.argv[1]); save(load()); sys.exit(0)
    if len(sys.argv) != 6: print(__doc__); print('usage: fetch_assets.py <group> <kind> <id> <res> "<use>"'); sys.exit(2)
    group, kind, aid, res, use = sys.argv[1:6]
    use_group(group); prov = load()
    fetch(dict(id=aid, kind=kind, res=res, use=use), prov); save(prov)
