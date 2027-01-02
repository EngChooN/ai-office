// 첫 장면: 모두 쉬는 사무실에서 여럿이 놀고 돌아다니는 모습. node hook.mjs [몇 명이 놀 때] [이름]
import { p, wait, record, mark } from './act.mjs'
import { closeAll } from './nav.mjs'
import { go } from './cam.mjs'
import { MOVE, px, pcSize, enter } from './pc.mjs'
const need = +(process.argv[2] ?? 4), name = process.argv[3] ?? 'st-hook'
await pcSize(MOVE); await p.reload(); await wait(4000); await closeAll(); await enter() // 막 열면 다 같이 놀러 나선다
const PLAY = { x: 0.3, z: 4.6 }; await go({ ...PLAY, zoom: 1.85, down: 1 })
const busy = () => p.evaluate(() => [...window.office3d.people.actors.values()].filter((a) => a.trip?.play?.isOn).map((a) => a.trip.play.on.model))
let b; for (let i = 0; i < 220; i++) { b = await busy(); if (b.length >= need) break; await wait(200) }
console.log(b.join())
await record(name, ...px(MOVE), async () => { mark('start'); await go({ ...PLAY, zoom: 2.3, down: 0.9 }, 6000) }); process.exit(0)
