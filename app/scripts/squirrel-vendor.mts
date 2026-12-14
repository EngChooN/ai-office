// 윈도우 설치 파일(Squirrel)의 그림 창을 4초 기다리지 않고 바로 띄우게, electron-winstaller vendor 폴더를 복사해 고친다.
// Update.exe(= vendor/Squirrel.exe)는 Program.cs AnimatedGifWindow.ShowWindow(TimeSpan.FromSeconds(4), …) 로 4초 뒤에야 창을 띄운다.
// 그 4.0(IL ldc.r8 = 0x23 + double)을 0.0으로 바꾼다. 조사: docs/design-refresh/renewal/win-installer/research.md §3
// 원본(node_modules)은 건드리지 않고, forge가 MakerSquirrel vendorDirectory 로 복사본을 쓴다.

import fs from 'node:fs'
import path from 'node:path'

const ldcR8 = (n: number) => {
  const b = Buffer.alloc(9)
  b[0] = 0x23
  b.writeDoubleLE(n, 1)
  return b
}

/** 4초 대기 숫자가 정확히 한 곳일 때만 0으로 바꾼다. electron-winstaller 판이 바뀌어 숫자가 없거나 여럿이면 빌드를 멈춘다 */
export function removeSplashDelay(exe: Buffer): Buffer {
  const from = ldcR8(4)
  const at = exe.indexOf(from)
  if (at < 0 || exe.indexOf(from, at + 1) >= 0) throw new Error(`[squirrel] Squirrel.exe 안의 4초 대기 숫자가 한 곳이 아닙니다(${at < 0 ? '없음' : '여러 곳'}) — electron-winstaller 판이 바뀌었는지 확인하세요`)
  const out = Buffer.from(exe)
  ldcR8(0).copy(out, at)
  return out
}

/** vendor 폴더를 to 로 새로 복사하고 그 안의 Squirrel.exe 만 고친다 */
export function prepareSquirrelVendor(from: string, to: string): void {
  fs.rmSync(to, { recursive: true, force: true })
  fs.cpSync(from, to, { recursive: true })
  const exe = path.join(to, 'Squirrel.exe')
  fs.writeFileSync(exe, removeSplashDelay(fs.readFileSync(exe)))
}
