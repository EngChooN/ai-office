#!/usr/bin/env python3
"""v1-diff.md 상세 대조표의 '구분' 칸을 세어 §1 개수 요약과 맞는지 확인한다.

실행: python3 v1-diff-count.py [v1-diff.md 경로]   (맞으면 0, 다르면 1로 끝남)

세는 규칙
- '# 영역별 상세 대조표' 아래, `<!-- 원본: v1-diff-parts/X.md -->` 표시로 영역(D1~D4, extra)을 나눈다.
- 머리글에 '구분' 칸이 있는 표만 센다. 첫 칸이 '구분'인 표(영역별 옛 개수 요약)와
  '구분' 칸이 없는 표(버튼 이름 정리, 추가 표 2 새 기능)는 기능 줄로 세지 않는다.
- 표 모양 두 가지를 다 처리한다: 4칸(구분이 3번째 칸), 추가 표 1의 6칸(구분이 마지막 칸).
  칸 위치는 머리글에서 '구분' 칸을 찾아 정하므로 다른 모양이 생겨도 같은 방식으로 센다.
- 머리글·구분선(|---|) 줄은 빼고, 글 속 `\\|`는 칸 나눔으로 보지 않는다.
- 구분 칸이 '–'/'—'인 줄은 "중복이라 세지 않음" 줄로 따로 보여 준다.
- 구분 칸 앞부분으로 분류한다: 그대로(있음) / 개선(됨) / 위치(만 바뀜·이동) / 사라짐(a) / 사라짐(b) / 새로(생김).
  '사라짐(b) · 다음 차례(…)'는 사라짐(b)로 세고 '다음 차례'로 따로도 센다.
"""
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

CATS = ["그대로", "개선", "위치만", "사라짐(a)", "사라짐(b)", "새로 생김"]
PREFIX = [("사라짐(a)", "사라짐(a)"), ("사라짐(b)", "사라짐(b)"), ("그대로", "그대로"),
          ("개선", "개선"), ("위치", "위치만"), ("새로", "새로 생김")]
DUP_MARK = {"–", "—", "-"}
AREAS = ["D1", "D2", "D3", "D4", "extra"]
AREA_OF_SUMMARY = {"D1": "D1", "D2": "D2", "D3": "D3", "D4": "D4", "목록 누락분": "extra"}


def split_row(line):
    return [c.strip() for c in re.split(r"(?<!\\)\|", line.strip())[1:-1]]


def is_sep(line):
    return set(line.replace("|", "").strip()) <= set("-: ")


def num(s):
    s = s.replace("*", "").replace(",", "").strip()
    return 0 if s in ("—", "–", "-", "") else int(s)


def category(v):
    for p, c in PREFIX:
        if v.startswith(p):
            return c
    return None


def main(path):
    lines = Path(path).read_text(encoding="utf-8").split("\n")
    start = next(i for i, l in enumerate(lines) if l.startswith("# 영역별 상세 대조표"))

    count = defaultdict(Counter)       # area -> cat -> n
    next_turn = Counter()              # area -> '다음 차례' n
    dup_rows, bad_rows = [], []
    feature_keys = defaultdict(list)   # 기능 이름 -> [(줄, 영역, 소제목, 구분)]
    new_table2 = 0
    area = heading = None
    hdr = None
    for no, line in enumerate(lines, 1):
        if no <= start:
            continue
        m = re.search(r"원본: v1-diff-parts/(\w+)\.md", line)
        if m:
            area = m.group(1)
        if line.startswith("#"):
            heading = line.lstrip("# ").strip()
        if not line.startswith("|"):
            hdr = None
            continue
        cells = split_row(line)
        if hdr is None:
            hdr = cells
            continue
        if is_sep(line):
            continue
        if "새 기능" in hdr and "구분" not in hdr:   # 추가 표 2(A안에만 있는 새 기능)
            new_table2 += 1
            continue
        if "구분" not in hdr or hdr[0] == "구분":
            continue
        if len(cells) != len(hdr):
            bad_rows.append((no, f"칸 수 {len(cells)} ≠ 머리글 {len(hdr)}", line))
            continue
        v = cells[hdr.index("구분")]
        name = cells[1] if hdr[0] == "#" else cells[0]
        if v in DUP_MARK:
            dup_rows.append((no, area, heading, name))
            continue
        c = category(v)
        if c is None:
            bad_rows.append((no, f"모르는 구분 '{v}'", line))
            continue
        count[area][c] += 1
        if "다음 차례" in v:
            next_turn[area] += 1
        key = re.sub(r"[\s*`\"“”'‘’]", "", name)
        if key not in ("—", "–", ""):
            feature_keys[key].append((no, area, heading, c))

    # §1 요약표 읽기
    summary, summary_text = {}, "\n".join(lines[:start])
    hdr = None
    for line in lines[:start]:
        if not line.startswith("|"):
            if hdr and hdr[0] == "영역":
                break
            hdr = None
            continue
        cells = split_row(line)
        if hdr is None:
            hdr = cells
            continue
        if is_sep(line) or hdr[0] != "영역":
            continue
        label = cells[0].replace("*", "")
        key = "합계" if label == "합계" else next((a for p, a in AREA_OF_SUMMARY.items() if label.startswith(p)), label)
        summary[key] = [num(x) for x in cells[1:]]  # 6구분 + 합계

    # 비교표
    ok = True
    print(f"| 영역 | " + " | ".join(CATS) + " | 합계 |")
    print("|---|" + "---|" * (len(CATS) + 1))
    tot = Counter()
    for a in AREAS + ["합계"]:
        got = [sum(count[x][c] for x in AREAS) if a == "합계" else count[a][c] for c in CATS]
        got.append(sum(got))
        want = summary.get(a)
        cells = []
        for i, g in enumerate(got):
            w = want[i] if want else None
            mark = "" if w == g else " ✗"
            ok &= (w == g)
            cells.append(f"{w}/{g}{mark}")
        print(f"| {a} | " + " | ".join(cells) + " |")
    print("(칸 = 요약 숫자/스크립트 숫자, ✗ = 다름)\n")

    # 요약 아래 문장 속 숫자
    b = sum(count[a]["사라짐(b)"] for a in AREAS)
    aa = sum(count[a]["사라짐(a)"] for a in AREAS)
    nt = sum(next_turn.values())
    old_app = sum(sum(count[a][c] for c in CATS if c != "새로 생김") for a in AREAS)
    checks = [
        ("지금 앱 기능(새로 생김 제외)", rf"새로 생김 제외\)\s*(\S+)건", old_app),
        ("시안에 없음(a+b)", r"그중 \*\*(\d+)건", aa + b),
        ("일부러 뺀 것", r"일부러 뺀 것은 (\d+)건", aa),
        ("'다음 차례' 표시", r"가운데 (\d+)건은 '다음 차례'", nt),
        ("이번 범위 밖", r"나머지 (\d+)건은 이번 범위 밖", b - nt),
        ("추가 표 2 새 기능", r"새 기능 (\d+)건은", new_table2),
    ]
    print("| 문장 속 숫자 | 요약 | 스크립트 |\n|---|---|---|")
    for label, rx, got in checks:
        m = re.search(rx, summary_text)
        w = num(m.group(1)) if m else None
        ok &= (w == got)
        print(f"| {label} | {w} | {got}{'' if w == got else ' ✗'} |")
    print()

    print(f"'다음 차례' 영역별: " + ", ".join(f"{a} {next_turn[a]}" for a in AREAS))
    print(f"\n구분 칸 '–'(중복이라 세지 않음) {len(dup_rows)}줄:")
    for no, a, h, n in dup_rows:
        print(f"  {no}행 [{a} · {h}] {n}")
    dups = {k: v for k, v in feature_keys.items() if len(v) > 1}
    print(f"\n같은 기능 이름이 두 번 이상 나온 줄 {len(dups)}묶음(다른 화면의 같은 이름일 수 있으니 눈으로 확인):")
    for k, v in dups.items():
        print("  " + " / ".join(f"{no}행 [{a} · {h[:24]}] {c}" for no, a, h, c in v))
    if bad_rows:
        ok = False
        print("\n읽지 못한 줄:")
        for no, why, line in bad_rows:
            print(f"  {no}행 {why}: {line[:120]}")
    print("\n결과:", "요약과 전부 일치" if ok else "요약과 다른 곳 있음")
    return 0 if ok else 1


if __name__ == "__main__":
    here = Path(__file__).resolve().parent
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else here / "v1-diff.md"))
