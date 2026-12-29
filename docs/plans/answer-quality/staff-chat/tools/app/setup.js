const { connect } = require('./c.js')
;(async () => {
  const p = await connect(); const v = process.argv[2]
  const r = await p.evaluate(async (cwd) => {
    const o = window.office
    await o.updateSettings({ isDeskPetOn: false })
    await o.setAutoFull(true)
    const base = { cwd, approvalMode: 'acceptEdits', teamId: null }
    const lead = await o.hire({ ...base, name: '한리더', role: '리더', avatar: 1, model: 'sonnet', effort: 'high', systemPrompt: '너는 메모앱 프로젝트의 리더다. 대표의 요청을 정리해 직접 하지 말고 담당 직원에게 맡기고, 진행을 조율해 결과를 보고한다. 범위가 불명확하면 확인한다.' })
    const dev = await o.hire({ ...base, name: '정개발', role: '개발', avatar: 2, model: 'sonnet', systemPrompt: '너는 메모앱 개발 담당이다. 맡은 기능을 구현하고 확인한 것과 확인 못 한 것을 나눠 보고한다.' })
    const gpt = await o.hire({ ...base, name: '이디자', role: '디자인', avatar: 3, provider: 'codex', model: 'gpt-6.3-astra', systemPrompt: '너는 메모앱의 디자인 담당이다. 화면 구성과 글자·색을 보고 사용자가 쓰기 쉬운지 판단해 제안한다.' })
    const lab = await o.createLab({ name: '메모앱 랩', goal: '누구나 쉽게 쓰는 메모 앱을 만든다', leadId: lead.id, memberIds: [lead.id, dev.id, gpt.id], color: '#4a90d9', cwd })
    return { lead: lead.id, dev: dev.id, gpt: gpt.id, lab }
  }, '/tmp/aqsc/proj-' + v)
  require('fs').writeFileSync(`/tmp/aqsc/ids-${v}.json`, JSON.stringify(r))
  console.log(JSON.stringify(r)); process.exit(0)
})().catch(e => { console.error(e.message); process.exit(1) })
