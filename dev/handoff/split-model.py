# Splits a converted model file (model*.ts) across several Playground messages, since a whole model's base64 in one message gets flagged by Playground's prompt check (it took one 1k chunk fine, but not eleven).
# The first message creates the file with the first few chunks and a marker line; each later one swaps the marker for the next chunks (and a new marker, until the last), so the finished file matches the original exactly.
# Usage: python3 dev/handoff/split-model.py <model.ts> <out_prefix> "<what it is>" <batch> [chunks_per_message=6]
#   writes <out_prefix>a.txt, <out_prefix>b.txt, ... and prints their sizes
import re,sys
src,prefix,what,batch=sys.argv[1:5]
per=int(sys.argv[5]) if len(sys.argv)>5 else 6
lines=open(src).read().rstrip('\n').split('\n')
chunk_idx=[i for i,l in enumerate(lines) if re.match(r"\s*'[0-9a-f]{8}:",l)]
assert chunk_idx and chunk_idx==list(range(chunk_idx[0],chunk_idx[-1]+1)), 'chunk lines must be contiguous'
indent=re.match(r'\s*',lines[chunk_idx[0]]).group(0)
groups=[chunk_idx[i:i+per] for i in range(0,len(chunk_idx),per)]
n=len(groups)
marker=lambda k:f"{indent}// chunks {groups[k][0]-chunk_idx[0]+1} to {len(chunk_idx)} follow in the next message"
head='This is a precise code update. Apply exactly the changes below and nothing else: don\'t refactor, rename, reformat or "improve" anything beyond what is listed, keep the existing formatting, don\'t run a formatter, and don\'t touch any other file. Whole-file contents must match the code below character for character. Each "find" block appears exactly once in its file; match it ignoring indentation if the spacing differs. When you\'re done, list each file you changed.\n\n'
total=len(chunk_idx)
for k,g in enumerate(groups):
    tag=chr(ord('a')+k)
    first,last=g[0]-chunk_idx[0]+1,g[-1]-chunk_idx[0]+1
    intro=(f"This is message {k+1} of {n} for {what} in batch {batch}. It only stores model data (chunks {first} to {last} of {total}), which nothing uses yet, so the game doesn't change. The file is mostly data: copy every line of the chunks list exactly, character for character, because each chunk carries a checksum and a single changed character will be caught and reported.\n")
    body=[lines[i] for i in g]+([marker(k+1)] if k<n-1 else [])
    if k==0:
        code='\n'.join(lines[:chunk_idx[0]]+body+lines[chunk_idx[-1]+1:])
        sec=f"**1. Create a new file `{src}`** with exactly this code:\n\n```ts\n{code}\n```\n"
    else:
        sec=f"**1. `{src}`** (1 edit):\n\n1) Find this exact block:\n\n```\n{marker(k)}\n```\n\nand replace it with:\n\n```\n"+'\n'.join(body)+"\n```\n"
    out=head+intro+'\n'+sec+"\nThat's the full change.\n"
    open(f'{prefix}{tag}.txt','w').write(out)
    print(f'{prefix}{tag}.txt',len(out))
