// 1-6 결과물: 세 직원에게 엑셀·파워포인트·워드를 실제로 맡긴다
import { connect, ids } from './c.mjs'
const p = await connect(), tail = ' 다 되면 report_file로 올려 주세요. 묻지 말고 정해서 하고, 보고는 세 줄 이내로 쉬운 말로 써 주세요. 파일 위치는 적지 마세요.'
const ask = {
  acc: '지출-12월.csv를 읽고 12월 지출 정리를 엑셀 파일로 만들어 주세요. 첫 장에 항목별 합계 표와 막대 그래프, 둘째 장에 날짜별 내역. 제목 줄 색은 딸기색으로 보기 좋게요.',
  cake: '딸기 시즌 메뉴 제안을 파워포인트 5장으로 만들어 주세요. 표지, 메뉴 세 가지(딸기 라떼·딸기 케이크·딸기 크루아상)를 한 장씩, 마지막은 준비할 것. 크림색 바탕에 딸기색 제목, 글씨는 크게, 그림은 도형으로 예쁘게 그려 주세요.',
  cs: '설 연휴 영업 안내문을 워드 파일 한 장으로 만들어 주세요. 제목, 인사 두 줄, 연휴 영업 시간 표, 마지막 인사. 시간은 예시로 정해 주세요. 가게 이름은 딸기 카페입니다.',
}
await p.evaluate(async ([ids, ask, tail]) => { for (const [k, v] of Object.entries(ask)) await window.office.instruct(ids[k], v + tail) }, [ids, ask, tail]); process.exit(0)
