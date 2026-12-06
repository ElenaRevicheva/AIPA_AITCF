#!/usr/bin/env python3
# For each poem visualized June 18, pull its real text and have Gemini pick the 2 SHARPEST
# stanzas (highest emotion + strongest image), translated to raw English. -> sharp_stanzas.json
import json, urllib.request, re, time

IDS = ['011','014','015','022','026','027','031','041','055','058','059','060','063','073','093','094']
OPENAI_KEY = ''
for l in open('/home/ubuntu/cto-aipa/.env', encoding='utf-8'):
    if l.startswith('OPENAI_API_KEY='): OPENAI_KEY = l.split('=',1)[1].strip().strip('"').strip("'")

def http_json(url, data=None, headers=None, timeout=60):
    req = urllib.request.Request(url, data=data, headers=headers or {})
    return json.load(urllib.request.urlopen(req, timeout=timeout))

def gem(prompt, max_tokens=900):
    body = json.dumps({"model":"gpt-4o-mini","max_tokens":max_tokens,"temperature":0.5,
        "messages":[{"role":"user","content":prompt}]}).encode()
    for a in range(4):
        try:
            d = http_json("https://api.openai.com/v1/chat/completions", data=body,
                headers={"Content-Type":"application/json","Authorization":"Bearer "+OPENAI_KEY})
            return d['choices'][0]['message']['content'].strip()
        except Exception as e:
            if a==3: raise
            time.sleep(2)

# complete-with-dates covers #007-046
print("fetching complete-with-dates...")
cwd = http_json("https://raw.githubusercontent.com/ElenaRevicheva/atuona/main/atuona-complete-with-dates.json")
if not isinstance(cwd, list): cwd = cwd.get('poems') or list(cwd.values())
def attr(p,t):
    for a in p.get('attributes',[]):
        if a.get('trait_type')==t: return a.get('value') or ''
    return ''
def from_cwd(pid):
    want=int(pid)
    for p in cwd:
        idv=(attr(p,'ID') or '').strip(); nm=p.get('name','')
        nn=(re.search(r'#(\d{1,3})',nm) or [None,None])[1]
        if idv==pid or (idv.isdigit() and int(idv)==want) or (nn and int(nn)==want):
            return attr(p,'Poem Text') or attr(p,'Russian Text'), (attr(p,'Poem') or nm)
    return '', ''
def from_meta(pid):
    try:
        m = http_json("https://raw.githubusercontent.com/ElenaRevicheva/atuona/main/metadata/%s.json"%pid)
        en = attr(m,'English Text') or attr(m,'English Translation')
        ru = attr(m,'Russian Text') or attr(m,'Poem Text')
        title = attr(m,'Poem') or attr(m,'Title') or m.get('name','')
        # English Text is sometimes actually the Russian (duplicate) -> detect cyrillic
        if en and not re.search(r'[А-Яа-я]', en): return en, title, 'en'
        return (ru or en), title, 'ru'
    except Exception as e:
        return '', '', 'ru'

out = []
for pid in IDS:
    if int(pid) <= 46:
        text, title = from_cwd(pid); lang='ru'
    else:
        text, title, lang = from_meta(pid)
    if not text.strip():
        print(f"#{pid}: NO TEXT"); continue
    prompt = (f"This is underground poem #{pid} \"{title}\"" + (" (Russian)" if lang=='ru' else "") + ", raw and unfiltered:\n\n"
        + text[:2600] + "\n\n"
        "Pick the TWO SHARPEST stanzas — the 2-4 line fragments with the highest emotional charge and the "
        "strongest, most haunting image or association; the lines that hit hardest and would land over film. "
        "Translate them into raw, natural English (simple heavy words, keep the underground edge; do not soften). "
        'Return ONLY JSON: {"id":"%s","title_en":"...","s1":"line\\nline\\nline","s2":"line\\nline\\nline"} '
        "Each stanza max 4 short lines.") % pid
    try:
        raw = gem(prompt).replace('```json','').replace('```','')
        j = json.JSONDecoder().raw_decode(raw[raw.find('{'):])[0]
        out.append({"id":pid,"title_en":j.get('title_en',''),"s1":j.get('s1','').strip(),"s2":j.get('s2','').strip()})
        print(f"#{pid} {j.get('title_en','')[:30]} | s1: {j.get('s1','')[:50].replace(chr(10),' / ')}")
    except Exception as e:
        print(f"#{pid}: extract failed {str(e)[:60]}")
    time.sleep(0.4)

json.dump(out, open('/home/ubuntu/atuona-montage/sharp_stanzas.json','w',encoding='utf-8'), ensure_ascii=False, indent=1)
print(f"\nSAVED {len(out)} poems -> sharp_stanzas.json ({len(out)*2} stanzas)")
