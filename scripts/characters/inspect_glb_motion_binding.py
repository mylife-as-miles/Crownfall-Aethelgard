#!/usr/bin/env python3
"""Report whether a GLB animation's target names exist in a resident GLB.

This is a structural check, not animation retargeting or visual qualification.
The input files are never modified.
"""
import argparse
import hashlib
import json
import struct
from pathlib import Path


def glb(path):
    data = path.read_bytes()
    if len(data) < 20 or data[:4] != b'glTF':
        raise ValueError(f'{path}: not a GLB')
    version, total, length, chunk = struct.unpack_from('<4I', data, 4)
    if version != 2 or total != len(data) or chunk != 0x4E4F534A or 20 + length > len(data):
        raise ValueError(f'{path}: invalid GLB header or JSON chunk')
    return json.loads(data[20:20 + length]), hashlib.sha256(data).hexdigest()


def report(source_path, resident_path):
    source, source_hash = glb(source_path)
    resident, resident_hash = glb(resident_path)
    nodes = source.get('nodes', [])
    target_names = {n.get('name') for n in resident.get('nodes', []) if n.get('name')}
    clips = []
    for animation in source.get('animations', []):
        animated = set()
        for channel in animation.get('channels', []):
            index = channel.get('target', {}).get('node')
            if index is not None:
                animated.add(nodes[index].get('name', f'<unnamed:{index}>'))
        matched = sorted(animated & target_names)
        clips.append({'name': animation.get('name'), 'channels': len(animation.get('channels', [])),
                      'animatedNodes': len(animated), 'matchingNames': matched,
                      'unmatchedNames': sorted(animated - target_names)})
    return {'scope': 'Node names only; does not certify rig compatibility or rendered motion.',
            'sourceSha256': source_hash, 'residentSha256': resident_hash, 'clips': clips}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('animation', type=Path)
    parser.add_argument('resident', type=Path)
    args = parser.parse_args()
    print(json.dumps(report(args.animation, args.resident), indent=2))
