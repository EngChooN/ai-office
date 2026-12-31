// 안내 창을 닫힌 것으로 두고 낮 시간으로 고정한다. 폰 비율 창(540×960)으로 맞춘다.
import { connect } from './c.mjs'
const p = await connect()
await p.evaluate(async () => {
  const o = window.office
  await o.updateSettings({ isOnboarded: true, isHintsOff: true, isFullAccessNoticeSeen: true, isProviderBannerSeen: true, isDeskPetOn: false, uiMode: 'light', dayNight: 'day', isWorkMode: false })
  Object.entries({ 'office:lastSeenVersion': '2.1.0', 'office:lastSeenLevel': '99', 'office:levelRevamp20Seen': '1', 'ai-office:start3d': '1', 'office:simple': 'off', 'ai-office:office3d': '1' }).forEach(([k, v]) => localStorage.setItem(k, v))
  location.reload()
})
await p.waitForTimeout(5000)
process.exit(0)
