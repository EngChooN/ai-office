# 1층 로비에 놀이 기구를 놓고 직원 취향·방침 "쉼"을 맞춘다 (앱을 끄고 부른다). 인자로 [[기구, x, z, 방향], …]을 주면 그 자리로
import json,sqlite3,sys
c=sqlite3.connect('/tmp/reel-3d/data/office.db')
d=json.loads(c.execute("select value from setting where key='office3d'").fetchone()[0])
L=json.loads(sys.argv[1]) if len(sys.argv)>1 else [['danceMachine',.75,2.75,0],['miniTramp',-.25,4.5,0],['airHockey',.75,6,1],['drum',-2,5.75,0],['boardGame',2.75,4.25,0],['karaoke',-2.5,3.5,0]]
d['items']=[dict(uid=f'reel:{i}',itemId='d3-'+m,floor=1,x=x,z=z,rot=r) for i,(m,x,z,r) in enumerate(L)]
d['owned']={};
for it in d['items']: d['owned'][it['itemId']]=d['owned'].get(it['itemId'],0)+1
d['policy']='rest'
I=json.load(open('/tmp/reel-3d/ids.json'))
T=dict(lead=['game','sporty'],acc=['music','sporty'],stock=['sporty','game'],cs=['music','game'],mk=['game','music'],des=['music','sporty'],dev=['game','sporty'],wr=['sporty','music'])
d['tastes']={I[k]:v for k,v in T.items()}
c.execute("update setting set value=? where key='office3d'",(json.dumps(d,ensure_ascii=False),)); c.commit()
