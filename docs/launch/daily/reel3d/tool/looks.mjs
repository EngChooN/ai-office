// 직원 생김새를 서로 다르게 하고, 1:1 대화를 한 번 실제로 나눈다
import { connect, ids } from './c.mjs'
const p = await connect()
console.log(await p.evaluate(async (ids) => {
  const R = { gender: 2, hair: 5, hairColor: 10, skin: 9, top: 5, bottoms: 5, shoes: 3, head: 3, topColor: 10, bottomsColor: 10, shoesColor: 10, headColor: 10 }
  const av = (c) => 7776024 + Object.keys(R).reverse().reduce((n, k) => n * R[k] + (c[k] ?? 0), 0)
  const L = {
    lead: { gender: 0, hair: 1, hairColor: 1, top: 1, topColor: 3 }, acc: { gender: 1, hair: 1, hairColor: 2, top: 1, topColor: 5 },
    stock: { gender: 0, hair: 3, hairColor: 4, top: 2, topColor: 2 }, cs: { gender: 0, hair: 2, hairColor: 3, top: 0, topColor: 7 },
    mk: { gender: 1, hair: 3, hairColor: 0, top: 2, topColor: 4 }, des: { gender: 0, hair: 4, hairColor: 5, top: 3, topColor: 6 },
    dev: { gender: 1, hair: 2, hairColor: 1, top: 3, topColor: 1, head: 2, headColor: 3 }, wr: { gender: 0, hair: 0, hairColor: 6, top: 4, topColor: 8 },
  }
  const o = window.office
  for (const [k, v] of Object.entries(L)) await o.updateStaff(ids[k], { avatar: av(v) })
  await o.updateStaff(ids.lead, { systemPrompt: '너는 작은 카페 운영팀의 팀장이다. 간단한 정리는 다른 직원에게 넘기지 않고 직접 바로 한다. 자료는 작업 폴더의 파일을 Read로 읽고 명령은 돌리지 않는다. 대표에게는 인사말 없이 결과부터 4줄 이내 쉬운 말로 보고한다. 파일 이름이나 경로는 적지 않는다.' })
  await o.instruct(ids.acc, '어떤 일을 맡길 수 있어요? 한 문장으로요.')
  return 'ok'
}, ids))
process.exit(0)
