# 임시(wincheck): 이번에 만든 Setup.exe(후)에서 Update.exe·그림만 원래 것으로 되돌린 '전' 판을 만든다.
# 사용: python -I wininstall_prep.py <후 Setup.exe> <electron-winstaller 폴더> <icon.ico> <출력 폴더>
import os, shutil, struct, subprocess, sys, tempfile, zipfile

src, ew, icon, out = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
vendor = os.path.join(ew, 'vendor')
raw = open(src, 'rb').read()
# zip은 Setup.exe 리소스(DATA/131) 안에 있고 뒤에 다른 리소스가 붙어 있다 — 끝 표시(EOCD)로 zip 구간만 잘라 연다
eocd = raw.rfind(b'PK\x05\x06')
cd_size, cd_off, clen = struct.unpack('<IIH', raw[eocd + 12:eocd + 22])
start = eocd - cd_size - cd_off
outer = zipfile.ZipFile(__import__('io').BytesIO(raw[start:eocd + 22 + clen]))
files = {i.filename: outer.read(i.filename) for i in outer.infolist()}
print('entries', {k: len(v) for k, v in files.items()})

pat4, pat0 = b'\x23' + struct.pack('<d', 4.0), b'\x23' + struct.pack('<d', 0.0)
orig = open(os.path.join(vendor, 'Squirrel.exe'), 'rb').read()
print('CHECK after Update.exe ldc4=%d / vendor ldc4=%d' % (files['Update.exe'].count(pat4), orig.count(pat4)))
spinner = open(os.path.join(ew, 'resources', 'install-spinner.gif'), 'rb').read()
gif = open(os.path.join(os.path.dirname(icon), 'installer-loading.gif'), 'rb').read()
print('CHECK background.gif == installer-loading.gif:', files['background.gif'] == gif)

# 전: vendor Squirrel.exe 원본에 빌드와 같은 아이콘을 넣는다(빌드도 rcedit으로 아이콘만 바꿈)
tmp = tempfile.mkdtemp()
upd = os.path.join(tmp, 'Update.exe')
shutil.copyfile(os.path.join(vendor, 'Squirrel.exe'), upd)
subprocess.run([os.path.join(vendor, 'rcedit.exe'), upd, '--set-icon', icon], check=True)
entries = dict(files)
entries['Update.exe'] = open(upd, 'rb').read()
entries['background.gif'] = spinner
zpath = os.path.join(tmp, 'before.zip')
with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for k, v in entries.items():
        z.writestr(k, v)
shutil.copyfile(src, os.path.join(out, 'after.exe'))
exe = os.path.join(out, 'before.exe')
shutil.copyfile(src, exe)
subprocess.run([os.path.join(vendor, 'WriteZipToSetup.exe'), exe, zpath], check=True)
for n in ('before', 'after'):
    print(n, os.path.getsize(os.path.join(out, n + '.exe')))
