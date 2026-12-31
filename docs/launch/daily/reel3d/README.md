# 3D 사무실 릴스 찍는 법 (2.1.0)

예시 카페 회사를 새 빈 데이터에 만들어 찍는다. 대표 데이터와 개발 창(9333·5173)은 쓰지 않는다. 촬영 앱은 9334·5273.
원본(녹화·예시 회사 데이터)은 `~/ai-office-backups/reel-3d-2027-01-01`에 있다.

## 준비
1. `git worktree add /tmp/reel-3d/wt v2.1.0`
2. `node_modules`와 `vendor`를 `/tmp/reel-3d/wt/app/`에 `cp -cR`로 복제한다 (`pnpm-lock.yaml`이 같은 작업본에서)
3. `/tmp/reel-3d/{home,data,rec,work,shop}`를 만들고 이 폴더의 `tool`을 `/tmp/reel-3d/tool`로 복사한다. `지출-12월.csv`는 `shop`으로 옮긴다
4. `home/Library/Keychains`와 `home/.codex/auth.json`을 진짜 것에 연결한다 (직원이 실제로 답하려면 필요)
5. `../n`은 Node 24로 실행하는 한 줄 스크립트다

예시 회사를 그대로 쓰려면 원본 폴더의 `data`·`shop`·`ids.json`을 `/tmp/reel-3d`에 놓고 `setup`·`looks`를 건너뛴다.

## 순서
`up.sh` → `setup.mjs`(직원 8명·팀 2개) → `looks.mjs`(생김새) → 앱을 끄고 `setting`의 `companyLevelMax`를 10으로, `office3d`를 지움(공사 표시 없애기) → `up.sh` → `ready.mjs`(안내 닫기·낮 고정)
→ `shoot-office.mjs`·`shoot-panel.mjs` → `shoot-work.mjs` → `reset.sh`(대화 비우기) → `shoot-room.mjs` → `stop.sh`
→ `node reel3d/edit.mjs <폴더>` → `tool/sheet.sh <폴더> "장면 이름들"`로 확인

## PC 창 (창 전체를 모니터 안에 보여 주는 판, 예: 0101-3d-pc)
`pc-reset.sh 11` → `pc-office.mjs`(전경→직원 누르기→대화) → `pc-room.mjs`(보내기→보고) → `pc-work.mjs`(책상) → `stop.sh` → `edit.mjs`. 장면표에는 `pc: true`를 쓴다.
- 창은 1280×792. 왼쪽 3D 사무실과 오른쪽 대화가 함께 보인다. 읽을 말만 `say`(크게 다시 쓰기)·`lens`(그 부분 확대)로 모니터 아래에 띄운다.
- 단체방을 찍을 때 옆 홍보팀에만 다른 일을 맡긴다. 같은 팀에 맡기면 그 보고가 방에 섞인다.
- 팀장은 명령을 돌리지 않으므로 지침에 자료 이름을 적어 둔다(`pc-room.mjs`가 한다). 안 적으면 되묻는다.
- 보고가 뜨는 순간에도 진행 줄의 경로가 잠깐 남는다. 보고 장면은 `came + 0.2`부터 쓴다.
- 대화가 열릴 때 3D 그림이 한 프레임 회색으로 빈다. 누르기는 `staff + 0.2`까지, 대화는 `staff + 0.31`부터 쓴다(그 프레임은 장면 모음으로 확인).
- 되물은 뒤에는 알림이 다음 촬영에 남을 수 있다. `pc-reset.sh`를 한 번 더 한다.
- 창 왼쪽 위 단추 셋은 캡처에 안 잡혀 편집에서 실제 자리(16, 15)에 그려 넣는다.

## 알아 둘 것
- `shoot-*.mjs`는 `join.mjs`로 영상까지 만든다. 녹화만 다시 이으려면 `join.mjs office room`처럼 부른다.
- 앱을 끄고 나서 편집한다. 같이 돌리면 크게 느려진다.
- `window.office3d`(카메라)는 개발 실행에만 있다. 움직임은 `cam.mjs`의 `go()`.
- 짧은 일은 10초 안에 끝난다. 책상에서 일하는 모습은 긴 일을 여러 개 이어 맡겨야 찍힌다.
- 마우스가 말풍선 위에 있으면 '답장·복사'가 뜬다. 누른 뒤 (20, 400)으로 치운다.
- 진행 줄에 `Read /private/tmp/…` 경로가 보인다. 그 줄은 자르거나 그 전에 끊는다.
- 저장소 갈래의 `app/build/icon.png`는 예전 아이콘일 수 있다. `icon-2.1.0.png`를 쓴다.
- `app.log`와 `peek.mjs`로 예시 직원 8명만 있는지 찍기 전에 본다.
