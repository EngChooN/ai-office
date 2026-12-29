// 지금 코드가 R2 장면에서 GPT 직원에게 붙이는 [방의 앞 글]을 그대로 만든다
import fs from 'node:fs'
import { roomContext } from '../../../../../../app/src/main/roomContext.ts'
const now = Date.now(); let id = 0
const me = (text: string) => ({ id: ++id, from: 'me', text, ts: now - 60000 + id, deliveries: [{ staffId: 'x', state: 'done' }] })
const st = (from: string, text: string) => ({ id: ++id, from, text, ts: now - 60000 + id })
const rows: any[] = [
  me('@이디자 메모 목록 화면은 어떻게 구성해야 쓰기 편할까?'), st('gpt', '목록은 한 줄 요약으로...'.padEnd(300, '가')),
  me('@이디자 그거 폰에서는 어떻게 달라져?'), st('gpt', '폰에서는 한 줄씩...'.padEnd(300, '가')),
  me('@정개발 지금 코드를 살펴보고 문제점과 고칠 점을 자세히 보고해 줘. 코드는 고치지 마.'), st('dev', fs.readFileSync(new URL('./dev-report.md', import.meta.url), 'utf8')),
]
const names: Record<string, string> = { gpt: '이디자', dev: '정개발' }
fs.writeFileSync(new URL('./ctx-now.txt', import.meta.url), roomContext(rows.reverse(), (i) => names[i]))
