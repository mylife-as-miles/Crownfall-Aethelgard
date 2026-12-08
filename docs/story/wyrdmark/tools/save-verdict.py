#!/usr/bin/env python3
"""save-verdict: write a judge's final answer (the last assistant text in its transcript, JSONL) to a verdict file,
without anyone retyping it.  usage: save-verdict.py <transcript.jsonl> <out VERDICT.md>   Prints only the score block."""
import json, sys, re
last = ''
for line in open(sys.argv[1], errors='replace'):
    try: o = json.loads(line)
    except Exception: continue
    m = o.get('message') or {}
    if (o.get('type') == 'assistant' or m.get('role') == 'assistant'):
        c = m.get('content')
        t = c if isinstance(c, str) else ''.join(p.get('text', '') for p in (c or []) if isinstance(p, dict) and p.get('type') == 'text')
        if t.strip(): last = t
        for p in (c if isinstance(c, list) else []):   # some runners hand the final answer back through a tool call
            if isinstance(p, dict) and p.get('type') == 'tool_use' and isinstance((p.get('input') or {}).get('message'), str): last = p['input']['message']
open(sys.argv[2], 'w').write(last.strip() + '\n')
blocks = re.findall(r'```\n?(.*?)```', last, re.S)
print((blocks[-1] if blocks else last[-600:]).strip()[:900])
