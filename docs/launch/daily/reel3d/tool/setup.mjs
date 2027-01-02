// 빈 앱에 예시 회사(꾸며 낸 카페)를 만든다: 직원 8명·팀 2개
import { connect, D } from './c.mjs'
import { writeFileSync } from 'node:fs'
const p = await connect()
const later = p.getByText('나중에 하기', { exact: true })
if (await later.count()) await later.first().click()
const ids = await p.evaluate(async (cwd) => {
  const o = window.office
  await o.updateSettings({ isDeskPetOn: false, uiMode: 'light' })
  const shop = await o.createTeam('카페 운영팀', '#6041DB')
  const pr = await o.createTeam('홍보팀', '#2F7DE1')
  const base = { cwd, approvalMode: 'acceptEdits', model: 'sonnet' }
  const short = ' 대표에게는 쉬운 말로 짧게 보고한다. 인사말 없이 결과부터 쓴다.'
  const list = [
    ['lead', '이리드', '운영 팀장', shop, '너는 작은 카페 운영팀의 팀장이다. 간단한 정리는 다른 직원에게 넘기지 않고 직접 바로 한다.'],
    ['acc', '한장부', '지출 정리', shop, '너는 작은 카페의 지출을 정리하는 직원이다.'],
    ['stock', '윤재고', '재고 확인', shop, '너는 작은 카페의 재고를 확인하는 직원이다.'],
    ['cs', '오친절', '손님 문의', shop, '너는 작은 카페의 손님 문의에 답하는 직원이다.'],
    ['mk', '서홍보', '홍보 팀장', pr, '너는 작은 카페의 홍보 팀장이다.'],
    ['des', '박디자', '디자인', pr, '너는 작은 카페의 디자이너다.'],
    ['dev', '최코드', '웹사이트', pr, '너는 작은 카페의 웹사이트를 만드는 직원이다.'],
    ['wr', '문글씨', '글쓰기', pr, '너는 작은 카페의 소식 글을 쓰는 직원이다.'],
  ]
  const r = { team: shop.id, pr: pr.id }
  for (const [i, [k, name, role, t, sys]] of list.entries()) r[k] = (await o.hire({ ...base, name, role, teamId: t.id, avatar: i + 1, systemPrompt: sys + short })).id
  await o.updateTeam(shop.id, { leadId: r.lead })
  await o.updateTeam(pr.id, { leadId: r.mk })
  return r
}, `${D}/shop`)
writeFileSync(`${D}/ids.json`, JSON.stringify(ids, null, 1))
console.log(ids)
process.exit(0)
