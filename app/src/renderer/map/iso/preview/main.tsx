// 아이소메트릭 칸 배치 시제품 미리보기 진입 (pnpm preview:iso) — 앱 창·preload 없이 브라우저에서 바로 뜬다
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { IsoArtGallery } from './IsoArtGallery'
import { IsoPrototypeApp } from './IsoPrototypeApp'
import { LevelUpDemo } from './LevelUpDemo'
import { preloadOfficeArt, USE_RENEWAL_ART } from '../officeSprite'
import { preloadPixelLab } from '../pixelLabSprite'
import { SpacesGallery } from './SpacesGallery'
import { RibbonTest } from './RibbonTest'
import { PartitionTest } from './PartitionTest'
import { PerfTest } from './PerfTest'
import { OfficeTest } from './OfficeTest'

const q = new URLSearchParams(location.search)
// ?gallery=1 → 그림 모음(이디자 A3: 품목 4방향·재질 단계·직원·고정 칸)
const isGallery = q.get('gallery') === '1'
// ?levelup=1 → 레벨업 연출 (이디자 C3)
const isLevelUp = q.get('levelup') === '1'
// ?spaces=1 → 디자인 보강 1단계 시안: 외관 E1~E7 · 회의실 6단계 · 휴게 공간 · 비정사각 평면 (이디자)
const isSpaces = q.get('spaces') === '1'
// ?ribbon=1 → 새 사무실 0단계 시험: 리본 직원 1명 (PixelLab 시트, 정리드 12-18)
const isRibbon = q.get('ribbon') === '1'
// ?partition=1 → 새 사무실 0단계 시험: 파티션 ㄴ자 이음(비트마스크 16모양, 기둥+팔 겹침 / 16장)
const isPartition = q.get('partition') === '1'
// ?perf=1 → 새 사무실 0단계 시험: Canvas 그리기 속도 측정(휴대폰·태블릿 실기기용)
const isPerf = q.get('perf') === '1'
// ?office=1 → 새 사무실 1단계: 내부 한 방 조립 + 리본 직원 행동 (studio-one 그림, 정리드 12-18)
const isOffice = q.get('office') === '1'

// 직원 그림(PixelLab)과 새 가구 그림(스위치가 켜져 있으면)을 다 읽고 그린다
void Promise.all([preloadPixelLab(), USE_RENEWAL_ART ? preloadOfficeArt() : null]).then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      {isOffice ? (
        <OfficeTest />
      ) : isPerf ? (
        <PerfTest />
      ) : isPartition ? (
        <PartitionTest />
      ) : isRibbon ? (
        <RibbonTest />
      ) : isSpaces ? (
        <SpacesGallery />
      ) : isLevelUp ? (
        <LevelUpDemo />
      ) : isGallery ? (
        <IsoArtGallery />
      ) : (
        <IsoPrototypeApp />
      )}
    </StrictMode>,
  ),
)
