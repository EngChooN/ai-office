// 카페 운영팀에 직원 4명을 더 뽑고(쉬는 직원이 많아야 사무실이 북적인다) 생김새를 정한다
import { connect, D, ids } from './c.mjs'
import { writeFileSync } from 'node:fs'
const p = await connect()
const got = await p.evaluate(async ([ids, cwd]) => {
  const R = { gender: 2, hair: 5, hairColor: 10, skin: 9, top: 5, bottoms: 5, shoes: 3, head: 3, topColor: 10, bottomsColor: 10, shoesColor: 10, headColor: 10 }
  const av = (c) => 7776024 + Object.keys(R).reverse().reduce((n, k) => n * R[k] + (c[k] ?? 0), 0), o = window.office, r = {}
  for (const [k, name, role, c] of [['bar', '고커피', '음료 담당', { gender: 1, hair: 4, hairColor: 3, top: 1, topColor: 4 }], ['cake', '주케익', '디저트 담당', { gender: 0, hair: 2, hairColor: 6, top: 3, topColor: 7 }], ['del', '나배달', '배달 담당', { gender: 1, hair: 0, hairColor: 4, top: 2, topColor: 6, head: 2, headColor: 5 }], ['ev', '한행사', '행사 담당', { gender: 0, hair: 3, hairColor: 1, top: 0, topColor: 1 }]])
    r[k] = (await o.hire({ cwd, approvalMode: 'acceptEdits', model: 'sonnet', name, role, teamId: ids.team, avatar: av(c), systemPrompt: `너는 작은 카페의 ${role} 직원이다.` })).id
  return r
}, [ids, `${D}/shop`])
writeFileSync(`${D}/ids.json`, JSON.stringify({ ...ids, ...got }, null, 1)); console.log(got); process.exit(0)
