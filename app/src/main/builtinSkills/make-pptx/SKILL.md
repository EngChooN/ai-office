---
name: make-pptx
description: 발표 자료(.pptx, PPT)가 필요할 때 쓴다. 슬라이드 제목과 핵심 문장을 정리해 PPT 파일로 만들어 업무 결과에 붙인다.
---

# PPT 만들기

대표가 "PPT로", "발표 자료로", ".pptx로" 달라고 하면 이 방법으로 파일을 만든다.

## 순서
1. 슬라이드 구성을 먼저 정한다. 한 장에 하나의 메시지, 제목 한 줄 + 핵심 문장 3~5개.
2. 작업 폴더 안에 `.pptx` 파일 하나를 만든다 (예: `분기-발표.pptx`).
3. 아래 도구 중 컴퓨터에 있는 것을 쓴다.
   - 파이썬: `python-pptx` (`import pptx`)
   - 노드: `pptxgenjs`
4. 만든 파일을 다시 열어 슬라이드 수와 각 제목을 확인한다.
5. 파일을 업무 결과에 붙이고, 보고에는 파일 이름과 슬라이드 제목 목록을 적는다.

## 파이썬 예
```python
from pptx import Presentation
prs = Presentation()
s = prs.slides.add_slide(prs.slide_layouts[1])  # 제목 + 내용
s.shapes.title.text = "이번 분기 요약"
body = s.placeholders[1].text_frame
body.text = "매출은 지난 분기보다 늘었다"
body.add_paragraph().text = "다음 분기 목표는 두 가지다"
prs.save("분기-발표.pptx")
```

## 지킬 것
- 다 만들면 `report_file`로 올린다 (작업 폴더에 저장한 파일의 절대 경로). 그래야 대표가 업무 결과에서 바로 열어 볼 수 있다.
- 제목은 반드시 제목 칸(placeholder)에 넣는다. 그래야 앱 미리보기와 목차에 나온다.
- 글은 짧게. 한 장에 문장 6개를 넘기지 않는다.
- 매크로(.pptm)·옛 형식(.ppt)은 만들지 않는다. 항상 `.pptx`.
- 도구가 없으면 임의로 설치하지 말고, 어떤 도구가 없는지 보고에 적어 대표에게 설치 승인을 요청한다. 끝내 못 만들면 "파일을 못 만들었다"고 사실대로 보고하고 슬라이드별 글을 대신 준다.
