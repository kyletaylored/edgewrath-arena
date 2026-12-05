# Replays paste-ready messages on the base copies and checks they reproduce the working files exactly.
# Usage: python3 dev/handoff/replay.py <base_dir> part-1.txt part-2.txt ...   (prints True per file)
import re,sys
base=sys.argv[1]; files={}
for m in sys.argv[2:]:
    msg=open(m).read()
    for sec in re.split(r'\*\*\d+\. ',msg)[1:]:
        f=re.search(r'`([^`]+)`',sec).group(1)
        if sec.startswith('Create') or sec.startswith('Replace'):
            files[f]=re.search(r'```tsx?\n(.*?)\n```',sec,re.S).group(1)+'\n'
        else:
            txt=files.get(f) or open(base+'/'+f).read()
            for old,new in re.findall(r'Find this exact block:\n\n```\n(.*?)\n```\n\nand replace it with:\n\n```\n(.*?)\n```',sec,re.S):
                assert txt.count(old)==1,(f,old[:60]); txt=txt.replace(old,new)
            files[f]=txt
for f,t in files.items(): print(f, t==open(f).read())
