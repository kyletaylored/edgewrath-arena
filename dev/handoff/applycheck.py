# Checks that paste-ready messages still apply to the files in the current checkout (every find block matches exactly once).
# Usage: python3 dev/handoff/applycheck.py part-1.txt part-2.txt ...   (prints ALL OK or each mismatch)
import re,sys
files={}
ok=True
for m in sys.argv[1:]:
    msg=open(m).read()
    for sec in re.split(r'\*\*\d+\. ',msg)[1:]:
        f=re.search(r'`([^`]+)`',sec).group(1)
        if sec.startswith('Create') or sec.startswith('Replace'):
            files[f]=re.search(r'```tsx?\n(.*?)\n```',sec,re.S).group(1)+'\n'; print(m.split('/')[-1], f, 'new/replace'); continue
        txt=files.get(f) or open(f).read()
        for k,(old,new) in enumerate(re.findall(r'Find this exact block:\n\n```\n(.*?)\n```\n\nand replace it with:\n\n```\n(.*?)\n```',sec,re.S),1):
            c=txt.count(old)
            if c!=1: ok=False; print('MISMATCH', m.split('/')[-1], f, 'edit', k, 'count', c, repr(old[:120]))
            else: txt=txt.replace(old,new)
        files[f]=txt
        print(m.split('/')[-1], f, 'edits applied' )
print('ALL OK' if ok else 'PROBLEMS')
