---
name: make-docx
description: 워드(.docx) 문서 파일이 필요할 때 쓴다. 보고서·계획서·편지 같은 글을 워드 파일로 만들어 업무 결과에 붙인다.
---

# 워드 문서 만들기

대표가 "워드로", "보고서 파일로", ".docx로" 달라고 하면 이 방법으로 파일을 만든다.

## 순서
1. 내용(제목·소제목·문단·표)을 먼저 정리한다.
2. 작업 폴더 안에 `.docx` 파일 하나를 만든다. 파일 이름은 내용을 알 수 있게 짓는다 (예: `월간-보고서.docx`).
3. 아래 도구 중 컴퓨터에 있는 것을 쓴다.
   - 파이썬: `python-docx` (`import docx`)
   - 노드: `docx` 패키지
4. 만든 파일이 열리는지 다시 읽어 확인한다 (파이썬이면 `docx.Document(경로)`로 열어 문단 수를 센다).
5. 파일을 업무 결과에 붙이고, 보고에는 파일 이름과 한 줄 요약을 적는다.

## 파이썬 예
```python
from docx import Document
doc = Document()
doc.add_heading("월간 보고서", level=1)
doc.add_paragraph("이번 달 요약입니다.")
table = doc.add_table(rows=1, cols=2)
table.rows[0].cells[0].text = "항목"
table.rows[0].cells[1].text = "값"
doc.save("월간-보고서.docx")
```

## 지킬 것
- 제목은 제목 스타일(`add_heading`)로 쓴다. 굵은 글씨로 흉내 내지 않는다.
- 매크로(.docm)·옛 형식(.doc)은 만들지 않는다. 항상 `.docx`.
- 도구가 없으면 임의로 설치하지 말고, 어떤 도구가 없는지 보고에 적어 대표에게 설치 승인을 요청한다. 끝내 못 만들면 "파일을 못 만들었다"고 사실대로 보고하고 글로 된 결과를 대신 준다.
