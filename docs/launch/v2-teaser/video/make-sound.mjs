// 릴스용 소리를 계산으로 만들어 audio/에 WAV(48kHz 16bit 스테레오)로 쓴다.
// 외부 샘플·음원 없음. 난수 씨앗이 고정이라 언제 돌려도 같은 파일이 나온다.
// 실행: node make-sound.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SR = 48000
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'audio')
const TAU = Math.PI * 2
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
const db = (v) => 10 ** (v / 20)

let seed = 20261223
function rand() {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const track = (sec) => {
  const n = Math.round(sec * SR)
  return { n, L: new Float64Array(n), R: new Float64Array(n) }
}

/** at초부터 dur초 동안 fn(t)를 좌우 균형 pan(-1~1)으로 더한다 */
function add(t, at, dur, gain, pan, fn) {
  const start = Math.round(at * SR)
  const len = Math.min(Math.round(dur * SR), t.n - start)
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4)
  const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4)
  const fade = Math.round(0.02 * SR) // 끝에서 '틱' 소리가 나지 않게
  for (let i = 0; i < len; i++) {
    const v = fn(i / SR) * Math.min(1, (len - i) / fade)
    t.L[start + i] += v * gl
    t.R[start + i] += v * gr
  }
}

/** RBJ 이차 필터 */
function biquad(type, f, q) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2
  const set = (freq) => {
    const w = (TAU * freq) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0 }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0 }
    else { b0 = al; b1 = 0; b2 = -al }
    b0 /= a0; b1 /= a0; b2 /= a0
    a1 = (-2 * c) / a0; a2 = (1 - al) / a0
  }
  set(f)
  const run = (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = x; y2 = y1; y1 = y
    return y
  }
  run.set = set
  return run
}

/** 옅은 울림: 빗살 필터 4개 + 전역 통과 2개. 좌우 길이를 달리해 넓게 */
function reverb(t, wet) {
  for (const [ch, off] of [['L', 0], ['R', 37]]) {
    const src = t[ch], sum = new Float64Array(t.n)
    const hp = biquad('hp', 250, 0.7)
    const input = src.map((v) => hp(v))
    for (const d0 of [1687, 1931, 2203, 2473]) {
      const d = d0 + off, buf = new Float64Array(d)
      let lp = 0
      for (let i = 0; i < t.n; i++) {
        const o = buf[i % d]
        lp = o * 0.55 + lp * 0.45
        buf[i % d] = input[i] + lp * 0.76
        sum[i] += o / 4
      }
    }
    for (const d0 of [557, 211]) {
      const d = d0 + off, buf = new Float64Array(d)
      for (let i = 0; i < t.n; i++) {
        const o = buf[i % d], v = sum[i] + o * 0.5
        buf[i % d] = v
        sum[i] = o - v * 0.5
      }
    }
    for (let i = 0; i < t.n; i++) src[i] += sum[i] * wet
  }
}

function peak(t) {
  let p = 0
  for (let i = 0; i < t.n; i++) p = Math.max(p, Math.abs(t.L[i]), Math.abs(t.R[i]))
  return p
}
function scale(t, g) {
  for (let i = 0; i < t.n; i++) { t.L[i] *= g; t.R[i] *= g }
}
function fadeEnds(t, inSec, outSec) {
  for (let i = 0; i < t.n; i++) {
    const g = Math.min(1, i / (inSec * SR), (t.n - 1 - i) / (outSec * SR))
    t.L[i] *= g; t.R[i] *= g
  }
}
function save(name, t) {
  if (peak(t) >= 1) throw new Error(`${name}: 클리핑`)
  const b = Buffer.alloc(44 + t.n * 4)
  b.write('RIFF', 0); b.writeUInt32LE(36 + t.n * 4, 4); b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22)
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34)
  b.write('data', 36); b.writeUInt32LE(t.n * 4, 40)
  for (let i = 0; i < t.n; i++) {
    b.writeInt16LE(Math.round(t.L[i] * 32767), 44 + i * 4)
    b.writeInt16LE(Math.round(t.R[i] * 32767), 46 + i * 4)
  }
  writeFileSync(join(OUT, name), b)
  console.log(name, (t.n / SR).toFixed(3) + '초')
}

// ── 악기 ─────────────────────────────────────────────
const attack = (t, a) => (t < a ? Math.sin((t / a) * Math.PI / 2) : 1)

/** 전자피아노: 약한 FM. 칠 때 살짝 밝고 금방 둥글어진다 */
const piano = (f, vel) => (t) =>
  attack(t, 0.006) * Math.exp(-t * 1.5) *
  (Math.sin(TAU * f * t + (0.35 + vel) * Math.exp(-t * 4) * Math.sin(TAU * f * t)) +
    0.22 * Math.exp(-t * 3) * Math.sin(TAU * 2 * f * t))

/** 마림바: 바탕음 + 네 배 배음이 빨리 사라짐 */
const marimba = (f) => (t) =>
  attack(t, 0.002) *
  (Math.exp(-t * 6.5) * Math.sin(TAU * f * t) +
    0.28 * Math.exp(-t * 20) * Math.sin(TAU * 3.93 * f * t) +
    0.05 * Math.exp(-t * 60) * Math.sin(TAU * 9.2 * f * t))

/** 베이스: 휴대폰 스피커에서도 들리게 2~4배 배음을 섞음 */
const bass = (f, dur) => (t) =>
  attack(t, 0.012) * Math.exp(-t * 1.6) * Math.min(1, (dur - t) / 0.06) *
  (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * 2 * f * t) +
    0.28 * Math.sin(TAU * 3 * f * t) + 0.14 * Math.sin(TAU * 4 * f * t))

// ── 반복음: 108BPM, 18마디 = 정확히 40초 (8 + 8 + 맺음 2) ──
function bed() {
  const t = track(40), BEAT = 60 / 108, BAR = BEAT * 4, S = BEAT / 2
  // [베이스, 화음]
  const LOOP = [
    [41, [57, 60, 64, 67]], // F
    [45, [55, 60, 64, 67]], // Am7
    [38, [57, 60, 65, 69]], // Dm7
    [36, [55, 60, 62, 67]], // C
    [46, [57, 62, 65, 69]], // Bb
    [45, [57, 60, 65, 67]], // F/A
    [43, [58, 62, 65, 69]], // Gm
    [36, [58, 60, 65, 67]], // C7sus
  ]
  const bars = [...LOOP, ...LOOP, [46, [57, 62, 65, 69]], [41, [57, 60, 64, 67]]]
  // 마림바가 8분음표 8칸에서 짚는 화음 자리(null = 쉼). 뒤로 갈수록 조금씩 달라진다
  const PATTERNS = [
    [0, null, 2, null, 3, 1, null, 2],
    [null, 1, 2, null, 3, null, 2, null],
    [0, null, 2, 3, null, 1, 2, null],
    [3, null, 2, null, 1, null, null, null],
  ]
  const human = () => rand() * 0.006
  bars.forEach(([root, chord], b) => {
    const at = b * BAR, last = b === bars.length - 1, second = b >= 8

    // 화음: 첫 박 + 짝수 마디는 '하나-둘반', 홀수 마디는 '하나-셋'
    const hits = last ? [0] : b % 2 ? [0, 4] : [0, 3]
    hits.forEach((h, k) => {
      const dur = last ? BAR : (k ? 8 - h : hits[1]) * S + 0.25
      chord.forEach((m, i) =>
        add(t, at + h * S + i * 0.008 + human(), dur, k ? 0.1 : 0.13, -0.35 + i * 0.23, piano(hz(m), k ? 0.35 : 0.6)))
    })

    // 베이스: 첫 박 길게, 셋째 박 뒤 짧게
    add(t, at, last ? BAR : BEAT * 2.4, 0.2, 0, bass(hz(root), last ? BAR : BEAT * 2.4))
    if (!last) add(t, at + 5 * S, BEAT * 1.2, 0.13, 0, bass(hz(b % 4 === 3 ? root + 7 : root), BEAT * 1.2))

    // 마림바: 처음 2마디는 비워 두고 들어온다
    if (b >= 2) {
      const pat = last ? [0, 1, 2, 3, null, null, null, null] : PATTERNS[(b + (second ? 1 : 0)) % 4]
      pat.forEach((deg, i) => {
        if (deg === null) return
        const up = 12 + (second && i === 4 ? 12 : 0)
        add(t, at + i * S + human(), 0.8, (i % 2 ? 0.1 : 0.13) * (0.9 + rand() * 0.2), 0.3, marimba(hz(chord[deg] + up)))
      })
    }

    // 셰이커: 4마디째부터 아주 옅게
    if (b >= 4 && !last) {
      for (let i = 0; i < 8; i++) {
        const bp = biquad('bp', 5600, 0.9)
        const g = (i % 2 ? 0.05 : 0.026) * (0.85 + rand() * 0.3)
        add(t, at + i * S + human(), 0.11, g, -0.3, (x) => bp(rand() * 2 - 1) * attack(x, 0.014) * Math.exp(-x * 38))
      }
    }
  })
  reverb(t, 0.28)
  for (const ch of ['L', 'R']) {
    const hp = biquad('hp', 55, 0.7), lp = biquad('lp', 9500, 0.6)
    t[ch] = t[ch].map((v) => lp(hp(v)))
  }
  scale(t, BED_GAIN)
  // 갑자기 튀는 봉우리만 부드럽게 누름 (0.5 아래는 그대로)
  const soft = (v) => { const a = Math.abs(v); return a < 0.5 ? v : Math.sign(v) * (0.5 + 0.25 * Math.tanh((a - 0.5) / 0.25)) }
  t.L = t.L.map(soft); t.R = t.R.map(soft)
  fadeEnds(t, 0.005, 0.6)
  save('bed.wav', t)
}
const BED_GAIN = 1

// ── 효과음 ───────────────────────────────────────────
function effect(name, sec, peakDb, build, fadeIn = 0.001, fadeOut = 0.015) {
  const t = track(sec)
  build(t)
  fadeEnds(t, fadeIn, fadeOut)
  scale(t, db(peakDb) / peak(t))
  save(name, t)
}

/** 높이가 from→to로 미끄러지는 둥근 소리 (위상을 적분해 끊김 없음) */
const glide = (from, to, speed, decay) => (t) =>
  attack(t, 0.0025) * Math.exp(-t * decay) *
  Math.sin(TAU * (to * t + ((from - to) * (1 - Math.exp(-t * speed))) / speed))

mkdirSync(OUT, { recursive: true })
bed()

effect('tap.wav', 0.09, -6, (t) => {
  add(t, 0, 0.09, 1, 0, glide(1250, 620, 90, 62))
  const lp = biquad('bp', 2600, 0.8)
  add(t, 0, 0.02, 0.5, 0, (x) => lp(rand() * 2 - 1) * Math.exp(-x * 320))
})

effect('pop.wav', 0.16, -6, (t) => {
  add(t, 0, 0.16, 1, 0, glide(330, 880, 32, 30))
  add(t, 0, 0.16, 0.22, 0, glide(660, 1760, 32, 48))
})

effect('ding.wav', 1.15, -6, (t) => {
  // 도 → 파: 반복음(바장조)과 어울리는 두 음
  const bell = (f) => (x) =>
    attack(x, 0.003) *
    (Math.exp(-x * 4.6) * Math.sin(TAU * f * x) + 0.2 * Math.exp(-x * 8) * Math.sin(TAU * 2 * f * x) +
      0.07 * Math.exp(-x * 16) * Math.sin(TAU * 3.01 * f * x))
  add(t, 0, 1.15, 0.75, -0.15, bell(hz(84)))
  add(t, 0.13, 1.02, 1, 0.15, bell(hz(89)))
  reverb(t, 0.2)
}, 0.001, 0.25)

effect('whoosh.wav', 0.45, -9, (t) => {
  const n = t.n
  for (const [ch, shift] of [['L', 0], ['R', 0.06]]) {
    const bp = biquad('bp', 500, 0.9), lp = biquad('lp', 5000, 0.7)
    for (let i = 0; i < n; i++) {
      const p = i / n
      if (i % 16 === 0) bp.set(450 + 2300 * Math.sin(Math.PI * Math.min(1, Math.max(0, p - shift + 0.03))) ** 2)
      t[ch][i] = lp(bp(rand() * 2 - 1)) * Math.sin(Math.PI * p ** 0.8) ** 2
    }
  }
}, 0.01, 0.04)
