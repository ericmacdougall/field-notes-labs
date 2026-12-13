from statistics import median
import json
from pathlib import Path
records=[json.loads(line) for line in Path('results.jsonl').read_text().splitlines()]
assert len(set(r['digest'] for r in records))==1
rows=[]
for mode in ('clean','queue','probe'):
 for w in (1,4,8):
    group=[r for r in records if r['mode']==mode and r['workers']==w]
    assert len(group)==5
    rows.append(dict(mode=mode,workers=w,**{key:median(r[key] for r in group) for key in ['ready','readback','repeated','probeCount','probe95','part95','peakMiB']}))
print(json.dumps(rows))
