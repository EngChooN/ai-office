import type { Entry } from './index.ts'

/** 비개발자 UX 개선 D·C5 (12-09) — uxdTools */
export default {
  'uxd.preset.title': { ko: '권한 단계', en: 'Permission level', ja: '権限の段階', zh: '权限级别' },
  'uxd.preset.label': { ko: '권한 단계 고르기', en: 'Choose a permission level', ja: '権限の段階を選ぶ', zh: '选择权限级别' },
  'uxd.preset.safe': { ko: '안전', en: 'Safe', ja: '安全', zh: '安全' },
  'uxd.preset.balanced': { ko: '균형', en: 'Balanced', ja: 'バランス', zh: '平衡' },
  'uxd.preset.free': { ko: '자유', en: 'Free', ja: '自由', zh: '自由' },
  'uxd.preset.desc.safe': { ko: '프로그램 실행은 막고, 파일 고치기·검색은 매번 물어봐요.', en: 'Running programs is blocked; editing files and searching ask every time.', ja: 'プログラムの実行は止め、ファイルの修正・検索は毎回確認します。', zh: '禁止运行程序，修改文件和搜索每次都会询问。' },
  'uxd.preset.desc.balanced': { ko: '검색·파일 보기는 알아서 하고, 파일 고치기·프로그램 실행은 매번 물어봐요.', en: 'Searches and views files on its own; asks every time before editing files or running programs.', ja: '検索・ファイルの閲覧は自分で進め、ファイルの修正・プログラムの実行は毎回確認します。', zh: '搜索和查看文件会自行处理，修改文件和运行程序每次都会询问。' },
  'uxd.preset.desc.free': { ko: '파일 보기·고치기·검색은 알아서 하고, 프로그램 실행만 매번 물어봐요.', en: 'Views and edits files and searches on its own; only running programs asks every time.', ja: 'ファイルの閲覧・修正・検索は自分で進め、プログラムの実行だけ毎回確認します。', zh: '查看、修改文件和搜索会自行处理，只有运行程序每次都会询问。' },
  'uxd.preset.risky': { ko: '위험한 명령은 어느 단계든 항상 막아요.', en: 'Risky commands are always blocked at every level.', ja: '危険なコマンドはどの段階でも常に止めます。', zh: '无论哪个级别，危险命令都会被禁止。' },
  'uxd.preset.custom': { ko: '직접 조정함 — 아래 세부 조정에서 따로 바꿨어요.', en: 'Adjusted by hand — changed separately in Fine-tune below.', ja: '個別に調整済み — 下の「細かい調整」で個別に変えました。', zh: '已手动调整 — 在下方"细节调整"中单独修改过。' },
  'uxd.preset.tuning': { ko: '세부 조정', en: 'Fine-tune', ja: '細かい調整', zh: '细节调整' },
} satisfies Record<string, Entry>
