# 휴게 구역 가구 4종 새 그림 (12-15)

옛 코드 도트 그림으로 남아 있던 휴게 구역 기본 가구 4종을 리뉴얼 화풍으로 교체. 칸 수·품목 id 그대로(manifest만 추가, 저장 자료 옮기기 없음).

| 품목 | 칸 | 고른 그림 | 비고 |
|---|---|---|---|
| zone-low-table (낮은 탁자) | 2x1 | t2/tile_0 좌우 반전 | 긴 변 ↘로 맞춤 |
| zone-bistro (카페 원탁) | 1x1 | s1/tile_0 | |
| zone-high-table (스탠딩 원탁) | 1x1 | s1/tile_4 | |
| zone-menu-board (메뉴판) | 1x1 | s1/tile_2 | 앞면 ↙ |

- 만든 방법: PixelLab create_tiles_pro 스타일 모드. 1칸 기준 그림 cat-tower·lv-bar-stool·floor-lamp(36×64), 2칸 기준 tea-table·lv-studio-sofa·lv-salad-bar(52×64). 20회 사용.
- 하보 그림 미사용(앱 자체 리뉴얼 그림만 기준) → 하보 겹침 해당 없음.
- 뒷모습(-ne)은 만들지 않음: r1·r2도 앞모습으로 그린다(원탁 셋은 방향 차이 거의 없음).
- 비교: compare-zone4.png (전 / 후 라이트 / 후 다크), 원본 캡처 shot-*.png
