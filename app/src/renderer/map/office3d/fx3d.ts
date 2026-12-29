// 물건에 덧붙이는 효과 — 물줄기·물결·김·불티·나비·꽃잎. 모형 이름마다 적어 두면 make()가 모형에 달아 준다
import type * as T from 'three'
import type { BitsLike, Models } from './models'
import type { Move } from './motion3d'

type At = readonly [x: number, y: number, z: number]
type Kit = InstanceType<Models['Kit']>
type Shoot = Omit<Extract<Move, { k: 'shoot' }>, 'k' | 'at' | 'fx' | 'ph'>

const HP = Math.PI / 2
const TAU = Math.PI * 2
const WATER = '#8cc8f5'
const FOAM = '#ffffff'
const PETAL = { blossom: ['#f9c3d1', '#ffe3ea'], maple: ['#f0a274', '#f7c08e'], ginkgo: ['#eecb6a', '#f7dc8e'] } as const

const cache = new WeakMap<Models, Record<string, (k: Kit) => void>>()

/** 모형 이름의 효과를 만든다. 없으면 null */
export function fxOf(K: Models, name: string): T.Object3D | null {
  let all = cache.get(K)
  if (!all) cache.set(K, (all = effects(K)))
  const draw = all[name]
  if (!draw) return null
  return K.exact(() => {
    const k = new K.Kit()
    draw(k)
    return k.group()
  })()
}

function effects(K: Models): Record<string, (k: Kit) => void> {
  const { box, cyl, sph, tor } = K.geo
  /** 한 자리에서 n개가 차례로 뿜어져 나온다 */
  const shoot = (b: BitsLike, n: number, at: At, o: Shoot, colors: readonly string[], s: number | number[], from = 0) => {
    for (let i = 0; i < n; i++) b.add(sph(7, 5), colors[i % colors.length], ...at, { s, mv: { k: 'shoot', at, fx: 1, ph: (i + from) / n, ...o } })
  }
  const ring = (b: BitsLike, at: At, r: number, n = 2, life = 2.4, from = 0) => {
    for (let i = 0; i < n; i++) b.add(tor(r, r * 0.05), FOAM, ...at, { rx: HP, s: [1, 1, 0.5], mv: { k: 'ring', at, fx: 1, ph: (i + from) / n, life } })
  }
  const steam = (k: Kit, at: At, n = 3, s = 0.04) => shoot(k.g, n, at, { vel: [0, 0.16, 0], life: 2.2, wob: 0.025, grow: 2.4 }, [FOAM], s)
  const smoke = (k: Kit, at: At, n = 4, s = 0.07) => shoot(k.g, n, at, { vel: [0.05, 0.32, 0], life: 3, wob: 0.06, grow: 2.6 }, [FOAM], s)
  const embers = (k: Kit, at: At, n = 5) => {
    for (let i = 0; i < n; i++) shoot(k.l, 1, [at[0] + Math.sin(i * 2.4) * 0.09, at[1], at[2] + Math.cos(i * 2.4) * 0.05], { vel: [0, 0.42, 0], life: 1.5, wob: 0.05, grow: 0.4 }, ['#ffc86b'], 0.018, i / n)
  }
  const notes = (k: Kit, at: At) => {
    ;['#5B9BEF', '#f08aa6', '#f2c14c'].forEach((c, i) => {
      const mv: Move = { k: 'shoot', at, fx: 1, ph: i / 3, vel: [(i - 1) * 0.08, 0.26, 0.04], life: 2.6, wob: 0.06 }
      k.m.add(sph(8, 6), c, ...at, { s: [0.042, 0.032, 0.02], mv }).add(box(0.012, 0.13, 0.012, 0.003), c, at[0] + 0.034, at[1] + 0.06, at[2], { mv }).add(box(0.055, 0.02, 0.012, 0.003), c, at[0] + 0.055, at[1] + 0.12, at[2], { rz: -0.4, mv })
    })
  }
  const sparkles = (k: Kit, spots: readonly At[]) =>
    spots.forEach((at, i) => {
      const mv: Move = { k: 'shoot', at, fx: 1, ph: i / spots.length, vel: [0, 0.02, 0], life: 1.8 }
      for (const rz of [0, HP]) k.l.add(cyl(0, 0.011, 0.07, 4), '#fff6d6', ...at, { rz, mv }).add(cyl(0, 0.011, 0.07, 4), '#fff6d6', ...at, { rz: rz + Math.PI, mv })
    })
  const butterflies = (k: Kit, at: At, r: number, colors: readonly string[] = ['#f7c948', '#8fbcf3']) =>
    colors.forEach((c, i) => {
      const ph = i * Math.PI
      const p: At = [at[0] + Math.cos(ph) * r, at[1] + i * 0.1, at[2] + Math.sin(ph) * r * 0.7]
      const mv: Move = { k: 'ride', at: p, fx: 1, ph, rx: r, rz: r * 0.7, v: 0.8 + i * 0.25, isTurning: true, flap: 13 }
      for (const s of [-1, 1]) k.m.add(sph(8, 5), c, p[0], p[1], p[2] + s * 0.035, { s: [0.032, 0.006, 0.036], mv })
      k.m.add(sph(6, 5), '#5a6678', ...p, { s: [0.034, 0.008, 0.008], mv })
    })
  const petals = (k: Kit, colors: readonly string[], y: number, r: number, n = 6) => {
    for (let i = 0; i < n; i++) shoot(k.m, 1, [Math.sin(i * 2.4) * r, y, Math.cos(i * 2.4) * r], { vel: [0.07, -0.27, 0.03], life: y / 0.27, wob: 0.09 }, [colors[i % 2]], [0.042, 0.01, 0.03], i / n)
  }
  /** 동그랗게 둘러 밖으로 떨어지는 물줄기 */
  const spray = (k: Kit, n: number, drops: number, r: number, y: number, vel: readonly [out: number, up: number], g: number, life: number, s: number) => {
    for (let i = 0; i < n; i++) {
      const [x, z] = [Math.sin((i / n) * TAU), Math.cos((i / n) * TAU)]
      shoot(k.m, drops, [x * r, y, z * r], { vel: [x * vel[0], vel[1], z * vel[0]], g, life }, [WATER, '#b5dcfa'], [s, s * 1.8, s], (i % 2) / 2)
    }
  }
  /** 가운데에서 솟았다 떨어지는 물기둥 */
  const jet = (k: Kit, y: number, up: number, g: number, s: number, n = 10) => {
    for (let i = 0; i < n; i++) shoot(k.m, 1, [0, y, 0], { vel: [Math.sin(i * 2.4) * up * 0.07, up * (0.86 + (i % 3) * 0.07), Math.cos(i * 2.4) * up * 0.07], g, life: (2 * up * 0.9) / g }, [i % 3 ? WATER : FOAM], [s, s * 1.9, s], i / n)
  }

  return {
    // 물
    fountain: (k) => {
      spray(k, 14, 6, 0.92, 1.32, [0.75, 0.3], 4, 0.75, 0.036)
      jet(k, 1.32, 2.9, 5, 0.05, 20)
      for (let i = 0; i < 7; i++) ring(k.m, [Math.sin(i * 0.9) * 1.47, 0.425, Math.cos(i * 0.9) * 1.47], 0.26, 2, 1.8, (i % 3) / 3)
      ring(k.m, [0, 1.335, 0], 0.75, 2)
    },
    smallFountain: (k) => {
      spray(k, 9, 4, 0.4, 0.89, [0.3, 0.4], 4, 0.67, 0.026)
      jet(k, 0.92, 1.75, 5, 0.034)
      for (let i = 0; i < 5; i++) ring(k.m, [Math.sin(i * 1.257) * 0.57, 0.272, Math.cos(i * 1.257) * 0.57], 0.12, 2, 1.6, (i % 3) / 3)
      ring(k.m, [0, 0.895, 0], 0.32, 2, 2)
    },
    pond: (k) => {
      ring(k.m, [-0.75, 0.085, -0.25], 0.26, 2, 3.4)
      ring(k.m, [0.15, 0.085, -0.45], 0.2, 2, 2.8, 0.5)
      // 이따금 물 위로 뛰는 물고기
      const at: At = [-0.1, 0.02, 0.42]
      const mv: Move = { k: 'shoot', at, fx: 1, vel: [-0.35, 1.05, 0], g: 2.6, life: 0.84 }
      k.m.add(sph(10, 7), '#f29a55', ...at, { s: [0.075, 0.04, 0.03], mv }).add(cyl(0.004, 0.035, 0.06, 8), '#f29a55', at[0] + 0.085, at[1], at[2], { rz: HP, mv })
    },
    aquarium: (k) => {
      for (const [x, z] of [[0.4, 0.06], [-0.42, 0.12]] as const) shoot(k.m, 4, [x, 0.68, z], { vel: [0, 0.2, 0], life: 2, wob: 0.012, grow: 1.6 }, [FOAM], 0.014)
    },
    cooler: (k) => {
      for (const [x, z] of [[0.05, 0.14], [-0.06, 0.135]] as const) shoot(k.m, 2, [x, 0.96, z], { vel: [0, 0.14, 0], life: 1.9, grow: 1.5 }, [FOAM], 0.018, x > 0 ? 0 : 0.5)
    },
    shower: (k) => {
      for (let i = 0; i < 9; i++) shoot(k.m, 3, [Math.sin(i * 2.4) * 0.075, 1.72, -0.24 + Math.cos(i * 2.4) * 0.06], { vel: [Math.sin(i * 2.4) * 0.18, -1.5, 0.16 + Math.cos(i * 2.4) * 0.14], g: 2, life: 0.82 }, [WATER], [0.011, 0.05, 0.011], (i % 4) / 4)
      ring(k.m, [0, 0.085, 0.05], 0.26, 3, 1.4)
      steam(k, [0.1, 0.5, 0.1], 4, 0.07)
    },
    coldBrew: (k) => {
      shoot(k.m, 2, [0, 1.33, 0], { vel: [0, -0.02, 0], g: 0.6, life: 0.62 }, ['#a87c58'], [0.014, 0.022, 0.014])
      shoot(k.m, 2, [0, 1.02, 0], { vel: [0, -0.02, 0], g: 0.6, life: 0.62 }, ['#a87c58'], [0.014, 0.022, 0.014], 0.5)
    },
    fishbowl: (k) => shoot(k.m, 3, [-0.07, 0.9, 0.05], { vel: [0, 0.1, 0], life: 1.7 }, [FOAM], 0.013),
    // 김과 연기
    coffee: (k) => {
      steam(k, [-0.95, 0.93, 0.23])
      shoot(k.m, 2, [-0.95, 0.965, 0.22], { vel: [0, -0.2, 0], life: 0.4 }, ['#9a6d4d'], [0.008, 0.02, 0.008])
    },
    coffeeCart: (k) => steam(k, [-0.25, 0.92, 0.17]),
    kettleShelf: (k) => steam(k, [-0.05, 0.97, 0], 4),
    teaTable: (k) => steam(k, [-0.37, 0.53, 0], 4),
    kitchen: (k) => steam(k, [0.6, 0.93, 0], 4, 0.06),
    foodTruck: (k) => smoke(k, [0.35, 1.56, -0.2]),
    bbq: (k) => {
      smoke(k, [0, 0.8, 0], 5, 0.06)
      embers(k, [0, 0.74, 0], 3)
    },
    airPurifier: (k) => shoot(k.g, 4, [0, 0.9, 0], { vel: [0, 0.22, 0], life: 2, wob: 0.05, grow: 2 }, [FOAM], 0.04),
    rocket: (k) => {
      for (let i = 0; i < 6; i++) shoot(k.g, 1, [Math.sin(i * 1.05) * 0.16, 0.14, Math.cos(i * 1.05) * 0.16], { vel: [Math.sin(i * 1.05) * 0.2, 0.05, Math.cos(i * 1.05) * 0.2], life: 1.7, grow: 2.2 }, [FOAM], 0.06, i / 6)
    },
    // 불
    fireplace: (k) => embers(k, [0.03, 0.3, 0.25]),
    firePit: (k) => embers(k, [0, 0.55, 0]),
    campfire: (k) => {
      embers(k, [0, 0.35, 0])
      smoke(k, [0, 0.55, 0], 4)
    },
    // 소리
    piano: (k) => notes(k, [-0.2, 1.1, 0.05]),
    jukebox: (k) => notes(k, [0, 1.26, 0.1]),
    recordShelf: (k) => notes(k, [0.1, 1.02, 0]),
    // 반짝임
    goldVault: (k) => sparkles(k, [[-0.25, 0.48, 0.23], [0.2, 0.62, 0.23], [0.02, 0.77, 0.2]]),
    goldStatue: (k) => sparkles(k, [[0.27, 1.27, 0.05], [-0.1, 0.9, 0.13], [0.08, 0.62, 0.14]]),
    diamond: (k) => sparkles(k, [[-0.32, 1.06, 0.3], [0.3, 0.95, 0.3], [0, 1.25, 0.15]]),
    trophy: (k) => sparkles(k, [[-0.18, 0.68, 0.2], [0.08, 1.16, 0.2], [0.28, 0.62, 0.2]]),
    trophyCase: (k) => sparkles(k, [[-0.44, 1, 0.37], [0.22, 1.02, 0.37], [-0.1, 0.42, 0.37], [0.55, 0.4, 0.37]]),
    // 화면과 기계
    arcade: (k) => {
      ;['#f08a78', '#5B9BEF', '#6fbf7a'].forEach((c, i) => {
        const at: At = [0, 1.2 - i * 0.075, 0.263]
        for (const x of [-0.12, 0, 0.12]) k.m.add(box(0.055, 0.04, 0.006, 0.002), c, x, at[1], at[2], { mv: { k: 'slide', a: 'x', v: 1.6, amp: 0.11, ph: i * 0.5, at, fx: 1 } })
      })
      k.m.add(box(0.08, 0.025, 0.006, 0.002), '#0A64D6', 0, 0.91, 0.263, { mv: { k: 'slide', a: 'x', v: 2.3, amp: 0.19, at: [0, 0.91, 0.263], fx: 1 } })
      shoot(k.l, 2, [0.03, 0.93, 0.264], { vel: [0, 0.32, 0], life: 0.75 }, ['#fff3a8'], [0.007, 0.02, 0.004])
    },
    treadmill: (k) => {
      for (let i = 0; i < 6; i++) k.m.add(box(0.46, 0.006, 0.035, 0.002), '#c3ccd8', 0, 0.183, -0.58, { mv: { k: 'belt', a: 'z', len: 1.22, life: 2.4, ph: i / 6, at: [0, 0.183, -0.58], fx: 1 } })
    },
    helipad: (k) => {
      for (let i = 0; i < 12; i++) k.l.add(sph(8, 6), '#ffd35c', Math.sin((i / 12) * TAU) * 2.18, 0.19, Math.cos((i / 12) * TAU) * 2.18, { s: [0.07, 0.05, 0.07], mv: { k: 'blink', v: 0.6, on: 0.5, ph: 1 - (i % 4) / 4, at: [0, 0, 0], fx: 1 } })
    },
    // 꽃과 나무
    flowers: (k) => butterflies(k, [0, 0.42, 0], 0.3),
    tulips: (k) => butterflies(k, [0, 0.45, 0], 0.3, ['#8fbcf3']),
    lavender: (k) => butterflies(k, [0, 0.48, 0], 0.3, ['#ffffff', '#f7c948']),
    gardenBed: (k) => butterflies(k, [0, 0.6, 0], 0.5),
    roseArch: (k) => butterflies(k, [0, 1.2, 0.3], 0.5, ['#f7a8c0', '#ffffff']),
    greenhouse: (k) => butterflies(k, [0, 0.95, 0], 0.45),
    blossom: (k) => petals(k, PETAL.blossom, 1.25, 0.5),
    maple: (k) => petals(k, PETAL.maple, 1.25, 0.5, 5),
    ginkgo: (k) => petals(k, PETAL.ginkgo, 1.25, 0.42, 5),
    blossomPot: (k) => petals(k, PETAL.blossom, 0.72, 0.18, 4),
  }
}
