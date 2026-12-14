#!/usr/bin/env python3
"""Validate reference-only pack; no gameplay/geometry claims."""
import json, re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def require(ok,msg):
    if not ok: raise ValueError(msg)
rules=json.loads((ROOT/'data/rules.dev-only.v0.2.json').read_text())
ref=json.loads((ROOT/'data/map.reference.v0.2.json').read_text())
require(rules['verificationStatus']=='dev-only-unverified' and rules['productionAllowed'] is False,'Rule isolation')
require(ref['verificationStatus']=='screenshot-observed-not-measured' and ref['productionAllowed'] is False and ref['geometryReady'] is False and ref['renderAuthorized'] is False,'Map/render gate')
require(not (ROOT/'data/map.blockout.v0.1.json').exists(),'Withdrawn map present')
require(len(ref['rooms'])==8 and len({r['id'] for r in ref['rooms']})==8,'Room labels')
rooms={r['id'] for r in ref['rooms']}; w,h=ref['source']['reviewedImageSizePx']
for r in ref['rooms']:
    x,y=r['approxAnchorPx']; require(0<=x<w and 0<=y<h,'Pixel anchor outside source')
for edge in ref['observedPerimeterConnections']+ref['observedCrossConnections']:
    require(len(edge)==2 and set(edge)<=rooms and len(set(edge))==2,'Invalid observed route')
require(set(ref['interiorBranchesPending'])=={'STORAGE','LAB'},'Interior uncertainty lost')
require(not any(k in ref for k in ('regions','doors','spawnPoints','meetingSeats','taskPoints','passageNodes')),'Unverified executable geometry')
for key in ('rolesByPlayerCount','spyRolesByPlayerCount'):
    for n,counts in rules[key].items(): require(sum(counts.values())==int(n),'DEV fixture role count')
mds=sorted(ROOT.glob('*.md')); require(len(mds)==19,'Expected 19 Markdown docs')
refs=0
for p in mds:
    s=p.read_text(); require(s.startswith('# '),'Heading missing')
    for target in re.findall(r'\]\(([^)]+)\)',s):
        if '://' in target or target.startswith('#'): continue
        require((p.parent/target.split('#')[0]).is_file(),f'Broken link {p.name}: {target}'); refs+=1
require(re.findall(r'^\| (R\d\d) \|',(ROOT/'RULE_VERIFICATION.md').read_text(),re.M)==[f'R{i:02}' for i in range(1,22)],'R IDs')
require(re.findall(r'^\| (T\d\d) \|',(ROOT/'DEVELOPMENT_PLAN.md').read_text(),re.M)==[f'T{i:02}' for i in range(1,19)],'T IDs')
require('3×3 管件网格' in (ROOT/'TASK_DESIGN.md').read_text(),'Pipe correction missing')
print(f'PASS: {len(mds)} Markdown docs; {refs} local links; two JSON files')
print('PASS: eight screenshot labels and pixel anchors; observed-route references; interior uncertainty retained')
print('PASS: old executable map removed; geometry/render/production denied; rule fixture isolated; R01-R21 and T01-T18 present')
print('LIMITATION: static pack checks only. No game-client test, complete walkthrough, metric geometry, playable map, rendering, rule equivalence or real-device validation. G1-G5 remain blocked.')
