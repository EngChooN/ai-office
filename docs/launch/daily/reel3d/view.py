#!/usr/bin/env python3
"""영상(mp4)을 결과물 창에서 60fps로 볼 수 있는 HTML로 만든다.

결과물 창은 <video>를 막으므로 H.264·AAC를 글자로 넣고 WebCodecs로 풀어 canvas에 그린다.
사용: python3 view.py reel.mp4 out.html ["제목"]
"""
import base64, json, os, subprocess, sys, tempfile

FF, FP = '/opt/homebrew/bin/ffmpeg', '/opt/homebrew/bin/ffprobe'
LIMIT = 5 * 1024 * 1024  # 결과물 창 한도
src, dst = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
title = sys.argv[3] if len(sys.argv) > 3 else '영상 미리보기'

def run(*a):
    return subprocess.run(a, check=True, capture_output=True, text=True).stdout

sec = float(run(FP, '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src))
os.chdir(tempfile.mkdtemp())
run(FF, '-v', 'error', '-y', '-i', src, '-vn', '-ac', '1', '-c:a', 'aac', '-b:a', '40k', 'a.m4a')
# 남는 용량을 화면에 준다 (글자로 바꾸면 4/3배, 5%는 여유)
rate = int((LIMIT * 0.95 * 3 / 4 - os.path.getsize('a.m4a')) * 8 / sec)
v = ['-vf', 'scale=540:960:flags=lanczos,fps=60', '-c:v', 'libx264', '-preset', 'veryslow', '-pix_fmt', 'yuv420p',
     '-b:v', str(rate), '-maxrate', '2000k', '-bufsize', '3000k', '-g', '120', '-keyint_min', '30']
run(FF, '-v', 'error', '-y', '-i', src, *v, '-pass', '1', '-an', '-f', 'null', os.devnull)
run(FF, '-v', 'error', '-y', '-i', src, *v, '-pass', '2', '-an', '-bsf:v', 'h264_mp4toannexb', '-f', 'h264', 'v.h264')
rows = [l.split(',') for l in run(FP, '-v', 'error', '-show_entries', 'packet=size,flags', '-of', 'csv=p=0', 'v.h264').split()]
sizes = [int(r[0]) for r in rows]
keys = [i for i, r in enumerate(rows) if r[1].startswith('K')]
vb = base64.b64encode(open('v.h264', 'rb').read()).decode()
ab = base64.b64encode(open('a.m4a', 'rb').read()).decode()
t=r'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>사무실 이야기 영상</title>
<style>html,body{margin:0;height:100%;background:#111;color:#fff;font:14px system-ui,sans-serif}
#w{display:flex;flex-direction:column;height:100%;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;padding:8px}
#s{position:relative;flex:1;min-height:0;width:100%;display:flex;justify-content:center;align-items:center;cursor:pointer}
canvas{max-width:100%;max-height:100%;aspect-ratio:9/16;background:#000}
#p{position:absolute;font-size:18px;background:rgba(0,0,0,.7);padding:14px 22px;border-radius:99px}
#c{display:flex;gap:10px;align-items:center;width:100%;max-width:420px}
button{background:#333;color:#fff;border:0;border-radius:8px;padding:8px 12px;font:inherit;cursor:pointer}
input{flex:1}</style></head><body><div id="w"><div id="s"><canvas id="cv" width="540" height="960"></canvas><div id="p">▶ 눌러서 재생 (소리 켜짐)</div></div>
<div id="c"><button id="b">재생</button><input id="r" type="range" min="0" max="1" value="0" aria-label="재생 위치"><span id="tm">0:00</span></div></div>
<script>
const SIZES=__SIZES__,KEYS=__KEYS__,FPS=60,N=SIZES.length,V="__V__",A="__A__";
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const $=id=>document.getElementById(id),cv=$('cv'),g=cv.getContext('2d'),msg=$('p'),range=$('r');range.max=N-1;
window.stat={drawn:0,skipped:0,errors:'',frame:0};
if(!window.VideoDecoder){msg.textContent='이 화면에서는 재생이 안 돼요. PC 앱에서 열어 주세요';$('c').hidden=true}else{
const data=bytes(V),off=[0];for(const n of SIZES)off.push(off[off.length-1]+n);
let i=4;while(!(data[i-4]===0&&data[i-3]===0&&data[i-2]===1&&(data[i-1]&31)===7))i++;
const codec='avc1.'+[data[i],data[i+1],data[i+2]].map(x=>x.toString(16).padStart(2,'0')).join('');
let dec,queue=[],feed=0,out=0,flushed=false,playing=false,pos=0,t0=0,ac=null,buf=null,src=null,last=-1,gen=0;
function reset(frame){
  gen++;const mine=gen;if(dec&&dec.state!=='closed')dec.close();queue.forEach(q=>q.f.close());queue=[];
  const k=[...KEYS].reverse().find(k=>k<=frame)??0;feed=out=k;flushed=false;last=-1;
  dec=new VideoDecoder({output:f=>{if(mine!==gen){f.close();return}queue.push({n:out++,f})},error:e=>{stat.errors=String(e);msg.textContent='재생 오류: '+e.message;msg.hidden=false}});
  dec.configure({codec,optimizeForLatency:false});
}
function pump(){
  while(feed<N&&queue.length+dec.decodeQueueSize<24){
    dec.decode(new EncodedVideoChunk({type:KEYS.includes(feed)?'key':'delta',timestamp:Math.round(feed*1e6/FPS),data:data.subarray(off[feed],off[feed+1])}));feed++}
  if(feed===N&&!flushed){flushed=true;dec.flush().catch(()=>{})}
}
const now=()=>ac?ac.currentTime:performance.now()/1000;
function stopSound(){if(src){src.onended=null;try{src.stop()}catch(e){}src=null}}
function startSound(){stopSound();if(ac&&buf&&pos<buf.duration){src=ac.createBufferSource();src.buffer=buf;src.connect(ac.destination);src.start(0,pos)}t0=now()-pos}
async function play(){
  if(!ac){try{ac=new AudioContext();buf=await ac.decodeAudioData(bytes(A).buffer)}catch(e){buf=null}}
  if(ac)await ac.resume();
  if(pos>=(N-1)/FPS){pos=0;reset(0)}
  playing=true;msg.hidden=true;$('b').textContent='멈춤';startSound();stat.audio=(ac?ac.state:"none")+" "+(buf?buf.duration:0);
}
function pause(){if(!playing)return;pos=now()-t0;playing=false;stopSound();$('b').textContent='재생'}
function tick(){
  if(playing)pos=Math.min((now()-t0),(N-1)/FPS);
  const want=Math.max(0,Math.min(N-1,Math.floor(pos*FPS+1e-6)));
  let pick=null;while(queue.length&&queue[0].n<=want){if(pick){pick.f.close();if(playing&&pick.n>last)stat.skipped++}pick=queue.shift()}
  if(pick){g.drawImage(pick.f,0,0,cv.width,cv.height);pick.f.close();last=pick.n;stat.drawn++;stat.frame=pick.n}
  pump();
  range.value=want;const s=Math.floor(want/FPS);$('tm').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  if(playing&&want>=N-1){pause();pos=(N-1)/FPS;msg.textContent='↻ 다시 보기';msg.hidden=false}
  requestAnimationFrame(tick);
}
const toggle=()=>playing?pause():play();
$('s').onclick=toggle;$('b').onclick=toggle;
range.oninput=()=>{const was=playing;pause();pos=range.value/FPS;reset(+range.value);if(was)play()};
reset(0);requestAnimationFrame(tick);
}
</script></body></html>'''
out = t.replace('<title>사무실 이야기 영상</title>', '<title>' + title.replace('<', '&lt;') + '</title>')
out = out.replace('__SIZES__', json.dumps(sizes, separators=(',', ':'))).replace('__KEYS__', json.dumps(keys, separators=(',', ':'))).replace('__V__', vb).replace('__A__', ab)
open(dst, 'w').write(out)
size = os.path.getsize(dst)
print(size, len(sizes), 'OK' if size <= LIMIT else '5MB 초과')
