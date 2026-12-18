# 창가 사무실 · 실내 1단계
전부 1배 투명 PNG. 좌상단 (0,0) 기준 픽셀. 바닥 중심 간격 (±32,16). 리본 72×72 발 (36,57), 키 50. 아래 가구점은 배치 제안이며 좌석 동작은 별도 확인한다. 확대할 때 최근접 픽셀로 표시한다.

|파일|폭×높이|기준점|배치|
|---|---|---|---|
|floor.png|64×32|32,16|바닥 중심|
|wall.png|32×88|0,72|벽 왼쪽 아래, 다음 장 +32,+16|
|window.png|60×72|30,36|벽 중앙에서 바닥보다 39 위|
|desk.png|74×49|37,35|바닥 중심, 상판 중심 37,14|
|chair.png|28×37|14,33|바닥 중심|
|monitor.png|25×21|12,20|상판|
|plant.png|29×41|14,38|바닥|
|kettle.png|16×17|8,16|상판|
|sofa.png|80×54|40,40|바닥|
|tv-off.png / tv-on.png|52×68|26,34|벽 같은 위치에서 교체|
|panel-n.png / panel-w.png / panel-e.png / panel-s.png|44×64|22,52|북·서 먼저, 동·남 다음|
|panel-post.png|44×64|22,52|기둥 마지막|
|panel-l.png|44×64|22,52|북+동+기둥 완성본, 개별 조각과 중복 금지|

낮은 판 20, 기둥 4×22. 북은 오른쪽 위, 동은 오른쪽 아래. 반대 벽은 좌우 반전. 오른팔 16열, 왼팔 15열이라 중심 간격 32에서 경계 한 열이 비칠 수 있어 연결부에서 왼팔 바깥 열을 한 열 연장 권장. 실제 시험 화면 검수 전.
미리보기는 docs/office-new/studio-one-preview.png. 픽셀랩 신규 원화에서 자르기, 색 조정, 투영과 크기 맞춤. 켠 TV에는 창의 하늘을 합성했다.

## 픽셀랩 원화 작업 번호
- wood 438032ef-b1b8-4310-857f-7bd8396a8ead
- white 49c3b44c-ffbe-49fd-9571-096cb8276d85
- window 88d6cb84-7e9c-4cfc-be5d-08b4a939829f
- desk c6a09b0a-ad3e-4a03-8189-bd4149b1b7a1
- chair 8e9171e8-8ace-467d-89d0-88a4daa690a2
- monitor 3bc03e55-fe72-43c4-a2ed-32bfdd7d7a2d
- plant ebb72670-d4b6-4519-814e-4c5eaca8a8b4
- glass 5a088901-59ea-4299-8e77-f729ea0a9815
- post b110988f-eeca-4d37-bd8e-eb20ee13ad6b
- kettle a1961383-2943-4264-81e2-0c6f74dd1fba
- sofa 996bd4e9-aea1-424d-bdb5-4b6f4a92c627
- tv-off bdd6d7af-ee0e-4429-994e-f52f87f360ec
- tv-on 1d36f93e-b18b-4b03-9733-e3cd69edea2c

## 이웃 칸 연결 보정
panel-w-join.png, panel-s-join.png 각 44×64, 기준점 (22,52). 위에서 설명한 바깥 한 열 연장을 적용한 파일이다. 이웃과 맞닿을 때 해당 방향 기본판 대신 쓴다.
