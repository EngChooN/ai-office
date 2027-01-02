// 3D 사무실의 딸린 판 규칙 (01-02 대표, 1안): 어떤 창이 부른 창 안에서 올라오고, 어떤 창이 따로 뜨는지
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p: string) => readFileSync(new URL(`../src/renderer/${p}`, import.meta.url), 'utf8')

test('혼자서도 쓸모 있는 창만 따로 뜬다', () => {
  for (const p of ['features/results/ResultViewer.tsx', 'components/artifact-viewer.tsx', 'features/staffPanel/StaffInfoView.tsx', 'features/away/AwayReport.tsx']) assert.match(read(p), /win=\{\{[^}]*isAlone: true/, p)
  assert.match(read('features/work/WorkDialog.tsx'), /viewer: \{[^}]*isAlone: true/)
  for (const p of ['features/HireDialog.tsx', 'features/OrgCreateDialog.tsx', 'features/AvatarEditor.tsx']) assert.doesNotMatch(read(p), /isAlone/, p)
})

test('확인은 묻는 창만 막는다', () => {
  for (const p of ['features/settingsKit.tsx', 'features/OrgPage.tsx', 'features/QuickChatPage.tsx', 'features/GroupRoomAbout.tsx', 'features/staffPanel/PanelMenu.tsx', 'features/staffPanel/InfoCards.tsx', 'features/roomWork/tidy.tsx', 'features/today/parts.tsx', 'features/secretary/SecretaryPage.tsx']) assert.match(read(p), /win="ask"/, p)
})

test('어느 창에도 딸리지 않는 안내는 앱 전체에 뜬다', () => {
  for (const p of ['features/connect/DeviceRequestDialog.tsx', 'features/RemoteUpgradeNotice.tsx', 'features/Tutorial.tsx']) assert.doesNotMatch(read(p), /<WorkDialog(?![^>]*isAppWide)[^>]*size="confirm"/, p)
})

test('판을 담는 자리도 윗줄만큼 내려온다', () => {
  assert.match(read('index.css'), /\.app-body > \[data-win-slot\] > \* \{ margin-top: 44px; \}/)
})
