# 윈도우 설치 화면 시안 2안 (2026-12-13)

대표 지시(12-12 결재 답): "설치율도 밑에 있으면 좋겠다, 사무실 내부·외부 두 안으로". 지난 A·B안(`../after/`)을 대신한다.

- `index.html` — 시안 모음(움직이는 그림·시간대별 장면·전후 비교·정해 주실 것). 그림이 모두 안에 들어 있다.
- `option-1-inside.*` — 1안 사무실 안 / `option-2-outside.*` — 2안 사무실 밖
  - `.gif` 설치 창에 넣을 그림(320×200, 300장·0.1초, 30초 한 번 재생 — 반복 표시(NETSCAPE) 없음)
  - `.png` 대표 장면(4.5초), `-2x.png` 2배, `-timeline.png` 0·2·4·6·10·20·30초, `-comparison.png` 실제 설치 창 캡처(`../actual/shot-020.png`) 위 합성
- 막대: 6초에 90%(빨리→천천히), 그 뒤 98% 근처까지 아주 천천히. 100%는 그리지 않는다(`src/common.py` `progress`). 2안은 본사 건물 창 27개가 같은 값에 맞춰 아래층부터 켜진다.
- 재료: 직원 `app/src/renderer/map/iso/pixellab/`(겹치기만, 색 입히기 없음), 가구·바닥·건물 `.../iso/office/`. 2안 밤 색은 `exteriorArt.ts` `nightTint`와 같은 규칙. 글꼴 Galmuri11(`docs/design-refresh/special-theme/fonts/`).

## 다시 만들기

```sh
python3 -m venv /tmp/ao-venv && /tmp/ao-venv/bin/pip install pillow fonttools brotli
mkdir -p /tmp/ao-fonts && /tmp/ao-venv/bin/python -c "from fontTools.ttLib import TTFont
for n in ['Galmuri11-Bold','Galmuri11','Galmuri9']:
    f=TTFont('docs/design-refresh/special-theme/fonts/%s.woff2'%n); f.flavor=None; f.save('/tmp/ao-fonts/%s.ttf'%n)"
/tmp/ao-venv/bin/python docs/design-refresh/renewal/win-installer/after2/src/build.py   # 저장소 맨 위에서
```

`index.html`은 이 폴더 그림을 base64로 묶은 것이다(묶는 스크립트는 저장소에 넣지 않음).
