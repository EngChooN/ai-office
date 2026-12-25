import json,sys,os,collections
H='/tmp/aqqa/home/'
def meta(rec):
  m=collections.defaultdict(set); searches=0; out=0; think=0
  for f in rec['transcripts']:
    for line in open(H+f):
      try:d=json.loads(line)
      except: continue
      if f.startswith('.claude'):
        msg=d.get('message') or {}
        if d.get('type')=='assistant' and msg.get('model'):
          m['model'].add(msg['model'])
          for c in msg.get('content',[]):
            if c.get('type')=='tool_use': m['tools'].add(c['name']); searches+= c['name']=='WebSearch'
            if c.get('type')=='server_tool_use': m['tools'].add(c['name'])
            if c.get('type')=='thinking': think+=1
        if d.get('effort'): m['effort'].add(str(d['effort']))
        if d.get('type')=='attachment': m['attach'].add(d['attachment'].get('type'))
      else:
        p=d.get('payload') or {}
        if d.get('type')=='turn_context': m['model'].add(p.get('model')); m['effort'].add(str(p.get('effort') or (p.get('collaboration_mode') or {}).get('settings',{}).get('reasoning_effort'))); m['verbosity'].add(str(p.get('verbosity')))
        if p.get('type')=='web_search_call': searches+=1
        if p.get('type') in('function_call','custom_tool_call'): m['tools'].add(p.get('name'))
  r={k:sorted(map(str,v)) for k,v in m.items()}; r['searches']=searches; return r
if __name__=='__main__':
  for f in sys.argv[1:]: print(os.path.basename(f),meta(json.load(open(f))))
