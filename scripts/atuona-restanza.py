#!/usr/bin/env python3
# Swap the flagged stanzas for DIFFERENT real ones from the SAME poem (do not invent).
# Then clear #093 s1 (its clip is being deleted). Updates sharp_stanzas.json in place.
import json, urllib.request, re, time

# poem_id -> slots to regenerate (avoiding the current text)
TARGETS = {'022':['s2'], '026':['s1','s2'], '055':['s1'], '058':['s1'],
           '059':['s2'], '060':['s1','s2'], '063':['s1'], '073':['s2']}

OPENAI_KEY = ''
for l in open('/home/ubuntu/cto-aipa/.env', encoding='utf-8'):
    if l.startswith('OPENAI_API_KEY='): OPENAI_KEY = l.split('=',1)[1].strip().strip('"').strip("'")
def http_json(url, data=None, headers=None, timeout=60):
    return json.load(urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers or {}), timeout=timeout))
def ai(prompt, mt=700):
    body=json.dumps({"model":"gpt-4o-mini","max_tokens":mt,"temperature":0.6,"messages":[{"role":"user","content":prompt}]}).encode()
    for a in range(4):
        try:
            d=http_json("https://api.openai.com/v1/chat/completions",data=body,headers={"Content-Type":"application/json","Authorization":"Bearer "+OPENAI_KEY})
            return d['choices'][0]['message']['content'].strip()
        except Exception as e:
            if a==3: raise
            time.sleep(2)

cwd=http_json("https://raw.githubusercontent.com/ElenaRevicheva/atuona/main/atuona-complete-with-dates.json")
if not isinstance(cwd,list): cwd=cwd.get('poems') or list(cwd.values())
def attr(p,t):
    for a in p.get('attributes',[]):
        if a.get('trait_type')==t: return a.get('value') or ''
    return ''
def full_text(pid):
    if int(pid)<=46:
        want=int(pid)
        for p in cwd:
            idv=(attr(p,'ID') or '').strip(); nm=p.get('name','')
            nn=(re.search(r'#(\d{1,3})',nm) or [None,None])[1]
            if idv==pid or (idv.isdigit() and int(idv)==want) or (nn and int(nn)==want):
                return attr(p,'Poem Text') or attr(p,'Russian Text')
        return ''
    m=http_json("https://raw.githubusercontent.com/ElenaRevicheva/atuona/main/metadata/%s.json"%pid)
    en=attr(m,'English Text') or attr(m,'English Translation'); ru=attr(m,'Russian Text') or attr(m,'Poem Text')
    return (en if (en and not re.search(r'[А-Яа-я]',en)) else (ru or en))

SHARP=json.load(open('/home/ubuntu/atuona-montage/sharp_stanzas.json',encoding='utf-8'))
by={p['id']:p for p in SHARP}
for pid,slots in TARGETS.items():
    p=by[pid]; text=full_text(pid)
    avoid=[p.get('s1','').replace('\n',' '), p.get('s2','').replace('\n',' ')]
    need=len(slots)
    prompt=(f"Underground poem #{pid}, raw and unfiltered:\n\n{text[:2600]}\n\n"
        f"These fragments are ALREADY used, do NOT pick them again:\n- "+"\n- ".join(a for a in avoid if a)+"\n\n"
        f"Choose {need} DIFFERENT, real stanza(s) from THIS poem (do not invent or paraphrase loosely) — the next "
        f"sharpest 2-4 line fragments with the highest emotional charge and strongest image/association. "
        f"Translate to raw natural English (simple heavy words, keep the underground edge). They must be distinct "
        f'from each other and from the used ones. Return ONLY JSON: {{"stanzas":["line\\nline","line\\nline"]}}')
    try:
        raw=ai(prompt); arr=json.loads(re.search(r'\{[\s\S]*\}',raw).group(0))['stanzas']
        for i,slot in enumerate(slots):
            p[slot]=arr[i].strip()
            print(f"#{pid} {slot} -> {arr[i][:55].replace(chr(10),' / ')}")
    except Exception as e:
        print(f"#{pid}: FAILED {str(e)[:70]}")
    time.sleep(0.4)

# #093 s1 ("In the belly, a twist") -> cleared; its clip (ivVDecy_.mp4) is being deleted.
by['093']['s1']=''
print("#093 s1 cleared (clip deleted)")
json.dump(SHARP, open('/home/ubuntu/atuona-montage/sharp_stanzas.json','w',encoding='utf-8'), ensure_ascii=False, indent=1)
print("saved sharp_stanzas.json")
