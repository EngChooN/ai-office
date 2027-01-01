// 기다리는 결재를 모두 허용한다 (예시 회사 전용)
import { connect } from './c.mjs'
const p = await connect()
console.log(await p.evaluate(async () => { let n = 0; for (const x of (await window.office.snapshot()).staff) for (const a of x.approvals) if (!a.questions) { await window.office.decide(a.id, true); n++ } return n })); process.exit(0)
