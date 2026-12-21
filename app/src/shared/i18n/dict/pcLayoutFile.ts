import type { Entry } from './index.ts'

// 시안 12개 PC 화면 B — pcLayoutFile
// 11번 '사무실 배치 파일' (layoutFile.) — 꾸미기 서랍 아래 줄 · 바꾸기 전 미리 보기 판 · 알림. 판단은 shared/layoutFileUi.ts
export default {
  // ── 서랍 아래 '배치 파일' 줄
  'layoutFile.rowTitle': { ko: '배치 파일 · 가구·벽지·바닥', en: 'Layout file · furniture, wallpaper, floors', ja: '配置ファイル · 家具・壁紙・床', zh: '布局文件 · 家具、墙纸、地板' },
  'layoutFile.save': { ko: '배치 저장', en: 'Save layout', ja: '配置を保存', zh: '保存布局' },
  'layoutFile.load': { ko: '배치 불러오기', en: 'Load layout', ja: '配置を読み込む', zh: '载入布局' },
  'layoutFile.rowNote': { ko: "사무실 그림 저장은 '내보내기'에 있어요.", en: "To save a picture of the office, use 'Export'.", ja: 'オフィスの画像保存は「書き出し」にあります。', zh: '保存办公室图片请用“导出”。' },
  // ── 저장 알림
  'layoutFile.saved': { ko: '배치를 저장했어요', en: 'Layout saved', ja: '配置を保存しました', zh: '布局已保存' },
  'layoutFile.savedDesc': { ko: '가구 {n}개', en: '{n} pieces of furniture', ja: '家具{n}個', zh: '家具 {n} 件' },
  'layoutFile.saveFail': { ko: '배치를 저장하지 못했어요', en: "Couldn't save the layout", ja: '配置を保存できませんでした', zh: '没能保存布局' },
  // ── 미리 보기 판
  'layoutFile.title': { ko: '배치 불러오기', en: 'Load layout', ja: '配置を読み込む', zh: '载入布局' },
  'layoutFile.now': { ko: '지금 배치', en: 'Current layout', ja: '今の配置', zh: '当前布局' },
  'layoutFile.next': { ko: '불러올 배치', en: 'Layout to load', ja: '読み込む配置', zh: '要载入的布局' },
  'layoutFile.count': { ko: '가구 {n}개', en: '{n} items', ja: '家具{n}個', zh: '家具 {n} 件' },
  'layoutFile.floor': { ko: '{n}층', en: 'Floor {n}', ja: '{n}階', zh: '{n} 楼' },
  'layoutFile.floorPick': { ko: '보는 층', en: 'Floor shown', ja: '表示する階', zh: '显示的楼层' },
  'layoutFile.floorEmpty': { ko: '이 층엔 가구가 없어요', en: 'No furniture on this floor', ja: 'この階に家具はありません', zh: '这层没有家具' },
  'layoutFile.mapLabel': { ko: '{side} · {floor} · {count}', en: '{side} · {floor} · {count}', ja: '{side} · {floor} · {count}', zh: '{side} · {floor} · {count}' },
  'layoutFile.bigger': { ko: '지금 사무실보다 넓은 배치예요. 넓은 부분은 빼고 놓아요.', en: "This layout is for a bigger office. The parts that don't fit are left out.", ja: '今のオフィスより広い配置です。入らない部分は外して置きます。', zh: '这个布局比现在的办公室大。放不下的部分会被略过。' },
  'layoutFile.missing': { ko: '가구 {n}개는 아직 없어서 빼고 놓을게요.', en: "{n} items aren't yours yet, so they'll be left out.", ja: '家具{n}個はまだ持っていないので外して置きます。', zh: '有 {n} 件家具你还没有，会被略过。' },
  'layoutFile.missingDesc': { ko: '상점에서 사면 다시 놓을 수 있어요. 공짜로 생기지는 않아요.', en: "Buy them in the shop to place them later. They don't come for free.", ja: 'ショップで買えば置けます。無料では手に入りません。', zh: '在商店买了之后就能摆放。不会免费获得。' },
  'layoutFile.missingList': { ko: '빠지는 가구: {list}', en: 'Left out: {list}', ja: '外す家具: {list}', zh: '略过的家具：{list}' },
  'layoutFile.blocked': { ko: '자리가 없어 못 놓는 가구 {n}개', en: "{n} items can't be placed because there's no room", ja: '場所がなくて置けない家具{n}個', zh: '有 {n} 件家具因为没有位置放不下' },
  'layoutFile.surfaces': { ko: '없는 벽지·바닥 {n}개는 지금 것을 그대로 둬요.', en: "For {n} wallpapers or floors you don't own, the current ones stay.", ja: '持っていない壁紙・床{n}個は今のままにします。', zh: '你没有的 {n} 个墙纸或地板会保持现在的样子。' },
  'layoutFile.seats': { ko: '직원 자리(책상·의자 지정)는 저장되지 않아요.', en: "Staff seats (which desk and chair is whose) aren't saved.", ja: '社員の席(机・椅子の割り当て)は保存されません。', zh: '员工座位（指定的桌椅）不会保存。' },
  'layoutFile.empty': { ko: '저장된 배치가 없어요.', en: 'There is no saved layout in this file.', ja: '保存された配置がありません。', zh: '这个文件里没有保存的布局。' },
  'layoutFile.nothing': { ko: '놓을 수 있는 가구가 없어요.', en: 'None of this furniture can be placed.', ja: '置ける家具がありません。', zh: '没有可以摆放的家具。' },
  'layoutFile.keepNow': { ko: '지금 배치는 그대로예요.', en: 'Your current layout stays as it is.', ja: '今の配置はそのままです。', zh: '当前布局保持不变。' },
  'layoutFile.cancel': { ko: '취소', en: 'Cancel', ja: 'キャンセル', zh: '取消' },
  'layoutFile.apply': { ko: '이 배치로 바꾸기', en: 'Use this layout', ja: 'この配置にする', zh: '换成这个布局' },
  'layoutFile.applying': { ko: '바꾸는 중', en: 'Changing…', ja: '変更中', zh: '正在更换' },
  'layoutFile.otherFile': { ko: '다른 파일 선택', en: 'Choose another file', ja: '別のファイルを選ぶ', zh: '选择其他文件' },
  // ── 고르기·적용 실패
  'layoutFile.errNotLayout': { ko: '사무실 배치 파일을 골라 주세요.', en: 'Please choose an office layout file.', ja: 'オフィスの配置ファイルを選んでください。', zh: '请选择办公室布局文件。' },
  'layoutFile.errNotLayoutDesc': { ko: '고른 파일은 배치 파일이 아니에요. 이 앱에서 저장한 배치 파일을 골라 주세요.', en: "That file isn't a layout file. Choose one saved from this app.", ja: '選んだファイルは配置ファイルではありません。このアプリで保存した配置ファイルを選んでください。', zh: '所选文件不是布局文件。请选择用本应用保存的布局文件。' },
  'layoutFile.errNewer': { ko: '더 새로운 앱에서 저장한 파일이에요.', en: 'This file was saved by a newer version of the app.', ja: '新しいバージョンのアプリで保存されたファイルです。', zh: '这个文件是用更新版本的应用保存的。' },
  'layoutFile.errNewerDesc': { ko: '앱을 새 버전으로 바꾼 뒤 열어 주세요.', en: 'Update the app, then open it again.', ja: 'アプリを新しいバージョンにしてから開いてください。', zh: '请先更新应用再打开。' },
  'layoutFile.errExpired': { ko: '미리 보기가 지났어요.', en: 'This preview is no longer valid.', ja: 'プレビューの期限が切れました。', zh: '这个预览已失效。' },
  'layoutFile.errExpiredDesc': { ko: '파일을 다시 골라 주세요.', en: 'Please choose the file again.', ja: 'ファイルをもう一度選んでください。', zh: '请重新选择文件。' },
  'layoutFile.errOther': { ko: '파일을 열지 못했어요.', en: "Couldn't open the file.", ja: 'ファイルを開けませんでした。', zh: '没能打开文件。' },
  'layoutFile.errOtherDesc': { ko: '다른 파일을 고르거나 잠시 뒤 다시 해 주세요.', en: 'Choose another file or try again in a moment.', ja: '別のファイルを選ぶか、少ししてからもう一度試してください。', zh: '请选择其他文件，或稍后再试。' },
  // ── 적용 뒤 알림 · 되돌리기
  'layoutFile.placed': { ko: '{n}개를 놓았어요', en: 'Placed {n} items', ja: '{n}個を置きました', zh: '已摆放 {n} 件' },
  'layoutFile.placedLeft': { ko: '{n}개는 빼고 놓았어요.', en: '{n} were left out.', ja: '{n}個は外して置きました。', zh: '有 {n} 件被略过。' },
  'layoutFile.undo': { ko: '방금 전 배치로 되돌리기', en: 'Go back to previous layout', ja: '直前の配置に戻す', zh: '恢复到刚才的布局' },
  'layoutFile.undoNote': { ko: '방금 전 배치는 앱을 끄면 사라져요.', en: 'The previous layout is gone once you quit the app.', ja: '直前の配置はアプリを終了すると消えます。', zh: '关闭应用后，刚才的布局就会消失。' },
  'layoutFile.undone': { ko: '방금 전 배치로 되돌렸어요', en: 'Back to the previous layout', ja: '直前の配置に戻しました', zh: '已恢复到刚才的布局' },
  'layoutFile.undoNone': { ko: '되돌릴 배치가 없어요', en: 'Nothing to go back to', ja: '戻せる配置がありません', zh: '没有可恢复的布局' },
  'layoutFile.undoFail': { ko: '되돌리지 못했어요', en: "Couldn't go back", ja: '戻せませんでした', zh: '没能恢复' },
} satisfies Record<string, Entry>
