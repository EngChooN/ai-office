// 1-5 목표 편 준비: 홈페이지 만들 두 사람의 지침
import { connect, D, ids } from './c.mjs'
const p = await connect(), short = ' 쉬운 말로 짧게, 결과부터 쓴다. 파일 이름·경로·개발 용어는 보고에 적지 않는다. 대표에게 묻지 말고 정해서 한다. 다른 직원이나 도우미에게 맡기지 않는다.'
await p.evaluate(async ([ids, cwd, short]) => {
  const o = window.office
  await o.updateTeam(ids.pr, { name: '만들기 팀' })
  await o.updateStaff(ids.mk, { role: '기획자', model: 'sonnet', cwd, systemPrompt: '너는 작은 카페의 기획자다. 맡은 일을 5분 안에 끝낸다. 문서는 작업 폴더에 글 파일 하나로 짧게 만든다.' + short })
  await o.updateStaff(ids.dev, { role: '프론트엔드 개발자', model: 'opus', cwd, systemPrompt: '너는 작은 카페의 홈페이지를 만드는 개발자다. 작업 폴더에 HTML 파일 하나로 만든다(외부 파일 없이, 그림은 이모지와 CSS). 낮은 창과 좁은 화면에서도 예쁘게 꽉 차고 글씨가 크다. 딸기색과 크림색을 쓰고, 큰 제목·메뉴 카드 네 개·주문할 수 있는 단추를 넣는다. 단추를 누르면 실제로 움직인다. 다 만들면 report_artifact로 결과물을 올린다.' + short })
}, [ids, `${D}/site`, short]); process.exit(0)
