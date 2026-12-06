# Builds one paste-ready Playground message from local changes.
# Usage: python3 dev/handoff/mkpart.py <base_dir> <out.txt> "<intro sentence>" <spec>
#   <base_dir>  copies of the files as Playground has them now (copy them here BEFORE editing)
#   <spec>      comma-separated items: new:path (create a file), replace:path (rewrite a whole file),
#               edit:path (exact find/replace blocks from a diff of <base_dir>/path against ./path)
# Keep each message under about 14k characters (see AGENTS.md).
import difflib,sys,json
base,outf,intro,spec=sys.argv[1:5]
head='This is a precise code update. Apply exactly the changes below and nothing else: don\'t refactor, rename, reformat or "improve" anything beyond what is listed, keep the existing formatting, don\'t run a formatter, and don\'t touch any other file. Whole-file contents must match the code below character for character. Each "find" block appears exactly once in its file; match it ignoring indentation if the spacing differs. When you\'re done, list each file you changed.\n\n'+intro+'\n'
out=[head]; n=0
for item in spec.split(','):
    kind,f=item.split(':'); n+=1
    if kind=='replace':
        code=open(f).read().rstrip('\n'); lang='tsx' if f.endswith('tsx') else 'ts'
        out.append(f"**{n}. Replace the entire contents of `{f}`** with exactly this code (delete everything that's there now):\n\n```{lang}\n{code}\n```\n")
    elif kind=='new':
        code=open(f).read().rstrip('\n'); lang='tsx' if f.endswith('tsx') else 'ts'
        out.append(f"**{n}. Create a new file `{f}`** with exactly this code:\n\n```{lang}\n{code}\n```\n")
    else:
        a=open(f"{base}/{f}").read().split('\n'); b=open(f).read().split('\n')
        groups=list(difflib.SequenceMatcher(None,a,b,autojunk=False).get_grouped_opcodes(2))
        full='\n'.join(a)
        out.append(f"**{n}. `{f}`** ({len(groups)} edit{'s' if len(groups)>1 else ''}):\n")
        for k,g in enumerate(groups,1):
            i1,i2,j1,j2=g[0][1],g[-1][2],g[0][3],g[-1][4]
            old='\n'.join(a[i1:i2]); new='\n'.join(b[j1:j2])
            # Widen the context (same lines on both sides) until the find block is unique.
            while full.count(old)!=1 and (i1>0 or i2<len(a)):
                if i1>0: i1-=1; j1-=1
                if i2<len(a): i2+=1; j2+=1
                old='\n'.join(a[i1:i2]); new='\n'.join(b[j1:j2])
            assert full.count(old)==1,(f,old)
            out.append(f"{k}) Find this exact block:\n\n```\n{old}\n```\n\nand replace it with:\n\n```\n{new}\n```\n")
out.append("That's the full change.\n")
open(outf,'w').write('\n'.join(out))
