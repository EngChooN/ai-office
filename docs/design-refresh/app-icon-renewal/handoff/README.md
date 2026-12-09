# 앱 아이콘 교체 — 개발 전달 (2026-12-09, 이디자)

대표 지시: "저 아이콘으로 적용되게 해줘. 알림 올 때도 저 아이콘으로."
확정 시안: 최고 레벨 사무실(E7) 동네 + 아래 남색 띠 "AI OFFICE" 픽셀 글자, macOS 27 기본 앱과 같은 틀.

## 파일
| 파일 | 용도 |
|---|---|
| `icon.png` | `app/build/icon.png` 대체. 1024px, 몸통 824px(100~924) + 시스템 그림자, 바깥 투명. 기존 파일과 같은 규격 |
| `mac-16 ~ mac-1024.png` | `build/icon.icns` 다시 만들 때 쓰는 크기별 그림 (iconutil 등) |
| `win-16 ~ win-256.png` | `build/icon.ico` 다시 만들 때. 여백을 줄여 몸통을 꽉 채운 판 |
| `icon-source-square-1024.png` | 모서리 없는 원본. Icon Composer(Tahoe 이후 방식)·안드로이드 적응형 아이콘·사이트 아이콘에 쓸 때 |

## 바꿔야 할 곳 (현재 코드 기준, 판단·구현은 개발 쪽)
- `app/build/icon.png`, `icon.icns`, `icon.ico` — `forge.config.mts`(icon: 'build/icon', DMG icon, 윈도우 setupIcon)가 이 셋을 씀
- 윈도우 설치기 `iconUrl`은 GitHub main의 `app/build/icon.ico`를 가리킴 → 푸시 후 반영
- 개발 모드 독 아이콘: `src/main/index.ts` `app.dock.setIcon(build/icon.png)` — 파일만 바꾸면 따라옴
- 장면 내보내기 `src/renderer/features/sceneExport/compose.ts`도 `build/icon.png`를 씀 → 새 그림에 글자 띠가 있어 내보낸 그림 속 로고가 어떻게 보이는지 확인 필요
- 소개 사이트 `site/assets/icon.png`·`apple-touch-icon.png`·`favicon-32.png`, 안드로이드 아이콘도 맞출지 대표 확인 권장

## 알림 아이콘
- 앱의 `new Notification({ title, body })`는 아이콘을 따로 지정하지 않음 → 맥·윈도우 모두 앱 번들 아이콘을 씀(추정, 일반 동작)
- 맥은 알림 센터 아이콘을 캐시함. 새 빌드 설치 후에도 옛 아이콘이 보이면 앱 재설치·재로그인으로 확인 필요
- 개발 모드(패키징 전)에서는 알림에 Electron 기본 아이콘이 나올 수 있음 → 확인은 패키징된 앱으로

## 확인 기준 (시각 검수)
독·Launchpad·Finder·알림 배너에서 틀 모양이 계산기 등 기본 앱과 같은 둥근 모양이고, 128px 이상에서 "AI OFFICE"가 읽혀야 함.
비교 그림: `../compare-town-text-macos.png`
