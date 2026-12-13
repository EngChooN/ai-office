# 임시(wincheck): 1.10.1 Setup.exe로 시험용 변형판을 만든다.
# 사용: python -I wintiming_prep.py <원본 Setup.exe> <WriteZipToSetup.exe> <출력 폴더>
import hashlib, io, os, shutil, struct, subprocess, sys, time, zipfile

src, writer, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
outer = zipfile.ZipFile(src)
files = {i.filename: outer.read(i.filename) for i in outer.infolist()}
nupkg_name = next(n for n in files if n.endswith('.nupkg'))
print('entries', {k: len(v) for k, v in files.items()})

# Update.exe 안 AnimatedGifWindow.ShowWindow(TimeSpan.FromSeconds(4)) 의 ldc.r8 4.0 을 0.0 으로
pat = b'\x23' + struct.pack('<d', 4.0)
upd = files['Update.exe']
assert upd.count(pat) == 1, upd.count(pat)
upd_nodelay = upd.replace(pat, b'\x23' + struct.pack('<d', 0.0))

# codex 폴더를 뺀 nupkg (크기 효과만 보려는 것 — 제품에 그대로 쓸 수 없음)
t = time.time()
inner = zipfile.ZipFile(io.BytesIO(files[nupkg_name]))
buf = io.BytesIO()
with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for i in inner.infolist():
        if '/resources/codex/' in i.filename:
            continue
        z.writestr(i, inner.read(i.filename), compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
slim_nupkg = buf.getvalue()
print('slim nupkg', len(files[nupkg_name]), '->', len(slim_nupkg), f'{time.time()-t:.0f}s')


def releases(nupkg):
    return f'{hashlib.sha1(nupkg).hexdigest().upper()} {nupkg_name} {len(nupkg)}'.encode()


def build(name, method, update=upd, nupkg=None):
    entries = dict(files)
    entries['Update.exe'] = update
    if nupkg is not None:
        entries[nupkg_name] = nupkg
        entries['RELEASES'] = releases(nupkg)
    zpath = os.path.join(out, name + '.zip')
    with zipfile.ZipFile(zpath, 'w', method, compresslevel=6 if method == zipfile.ZIP_DEFLATED else None) as z:
        for k, v in entries.items():
            z.writestr(k, v)
    exe = os.path.join(out, name + '.exe')
    shutil.copyfile(src, exe)
    subprocess.run([writer, exe, zpath], check=True)
    os.remove(zpath)
    print(name, os.path.getsize(exe))


shutil.copyfile(src, os.path.join(out, 'base.exe'))
import json
full, slim = len(files[nupkg_name]), len(slim_nupkg)
json.dump({'base': full, 'ctrl': full, 'nodelay': full, 'store': full, 'best': full, 'slim': slim, 'slimbest': slim}, open(os.path.join(out, 'pkgsize.json'), 'w'))
build('ctrl', zipfile.ZIP_DEFLATED)
build('nodelay', zipfile.ZIP_DEFLATED, update=upd_nodelay)
build('store', zipfile.ZIP_STORED)
build('slim', zipfile.ZIP_DEFLATED, nupkg=slim_nupkg)
build('best', zipfile.ZIP_STORED, update=upd_nodelay)
build('slimbest', zipfile.ZIP_STORED, update=upd_nodelay, nupkg=slim_nupkg)
