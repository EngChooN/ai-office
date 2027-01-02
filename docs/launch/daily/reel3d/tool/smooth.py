# 영상이 정말 매끄러운지 잰다: python3 smooth.py <영상.mp4> [timeline.json]
# 이웃한 두 장을 작은 회색 그림으로 견줘, 똑같은 장(멈춤)이 가장 길게 이어진 곳과 장면 안에서 갑자기 튄 곳을 찾는다
import json,subprocess as S,sys,numpy as np
F='/opt/homebrew/bin/ffmpeg';f=sys.argv[1]
info=S.run([F.replace('ffmpeg','ffprobe'),'-v','error','-select_streams','v','-show_entries','stream=width,height,r_frame_rate,avg_frame_rate,nb_frames','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip()
w,h=270,480
p=S.Popen([F,'-v','error','-i',f,'-vf',f'scale={w}:{h}:flags=area,format=gray','-f','rawvideo','-'],stdout=S.PIPE)
d=[];last=None
while len(b:=p.stdout.read(w*h))==w*h:
    a=np.frombuffer(b,np.uint8).astype(np.int16)
    if last is not None: x=np.abs(a-last); d.append((x.mean(),int((x>6).sum())))
    last=a
m=np.array([x[0] for x in d]);c=np.array([x[1] for x in d]);fps=eval(info.split(',')[2])
still=c==0 # 눈에 보일 만큼 달라진 점이 하나도 없음
def runs(q):
    best=n=0
    for v in q: n=n+1 if v else 0; best=max(best,n)
    return best
print('영상',info,'장 수',len(d)+1)
if len(sys.argv)>2:
    for t in json.load(open(sys.argv[2]))['captions']:
        a,b=round(t['from']*fps),round(t['to']*fps)-1;k,q=m[a:b],still[a:b]
        print(f"{t['from']:6.2f}~{t['to']:5.2f}초 {t['text']!r:28} 초당 새 장면 {(~q).sum()/max(1,len(q))*fps:4.0f} · 가장 긴 멈춤 {runs(q)/fps:.2f}초 · 변화 가운데 {np.median(k):.2f} 최대 {k.max():.2f}")
else: print('초당 새 장면 %.0f · 가장 긴 멈춤 %.2f초'%((~still).mean()*fps,runs(still)/fps))
