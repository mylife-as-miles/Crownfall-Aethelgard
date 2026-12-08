#!/usr/bin/env python3
"""Make a runtime variant of a CC0 texture set: resize and partly desaturate the albedo. Records it in graveyard/provenance.json.
usage: mk_variant.py <src group/tex/id> <out id> <size> <albedo saturation 0..1> [gain]"""
import sys, os, json, hashlib, datetime
from PIL import Image, ImageEnhance
ROOT='/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/assets-public/assets/story/wyrdmark'
src,out,size,sat=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]); gain=float(sys.argv[5]) if len(sys.argv)>5 else 1.0
sd=os.path.join(ROOT,src); od=os.path.join(ROOT,'graveyard','tex',out); os.makedirs(od,exist_ok=True)
sha=lambda p: hashlib.sha256(open(p,'rb').read()).hexdigest()
files=[]
for name in ('diff','nor','arm'):
    p=os.path.join(sd,name+'.jpg')
    if not os.path.exists(p): continue
    im=Image.open(p).convert('RGB')
    if im.size[0]!=size: im=im.resize((size,size),Image.LANCZOS)
    if name=='diff':
        if sat!=1: im=ImageEnhance.Color(im).enhance(sat)
        if gain!=1: im=ImageEnhance.Brightness(im).enhance(gain)
    o=os.path.join(od,name+'.jpg'); im.save(o,quality=90)
    files.append(dict(path=f'tex/{out}/{name}.jpg',derived_from=f'{src}/{name}.jpg',source_sha256=sha(p),sha256=sha(o),bytes=os.path.getsize(o)))
pp=os.path.join(ROOT,'graveyard','provenance.json'); prov=json.load(open(pp))
sid=src.split('/')[-1]; grp=src.split('/')[0]
base=json.load(open(os.path.join(ROOT,grp,'provenance.json')))['assets'][sid]
prov['assets'][out]=dict(use=f'runtime variant of {sid}: '+base['use'],page=base['page'],authors=base['authors'],licence='CC0 1.0',source=base['source'],fetched=datetime.date.today().isoformat(),files=files,
    changes=f'derived from {src} (see its entry for the download URLs): resized to {size}x{size} (Lanczos), albedo saturation x{sat}, brightness x{gain}, JPEG q90; displacement map dropped')
json.dump(prov,open(pp,'w'),indent=1,sort_keys=True); print(out,sum(f['bytes'] for f in files)//1024,'KB')
