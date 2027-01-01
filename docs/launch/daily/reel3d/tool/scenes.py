# 장면마다 한 장씩 폭 360으로 모은다 (daily 폴더에서): python3 reel3d/tool/scenes.py 0101-3d-story
import json,subprocess as S,math,sys,tempfile
N=sys.argv[1];W=tempfile.mkdtemp()
t=json.load(open(N+'/timeline.json'));F='/opt/homebrew/bin/ffmpeg'
c=t['captions'];P=[]
for i,x in enumerate(c):
    f=f'{W}/q{i:02}.png';S.run([F,'-v','error','-y','-ss',str(x['from']+(x['to']-x['from'])*.75),'-i',N+'/reel.mp4','-frames:v','1','-vf','scale=360:-1',f],check=True)
S.run([F,'-v','error','-y','-start_number','0','-i',W+'/q%02d.png','-frames:v','1','-vf',f'tile=6x{math.ceil(len(c)/6)}',N+'/scenes-360.png'],check=True)
print(len(c),t['seconds'])
