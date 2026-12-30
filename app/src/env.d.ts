/// <reference types="@electron-forge/plugin-vite/forge-vite-env" />
/// <reference types="vite/client" />
import type { OfficeApi } from './shared/types'
import type { OfficeUpdateApi } from './shared/updateCheck'
import type { OfficePackApi } from './shared/staffPack'
import type { OfficeSceneApi } from './shared/sceneExport'
import type { OfficePetApi, OfficePocketApi } from './shared/deskPet'
import type { OfficeErrorsApi } from './shared/errorReport'
import type { OfficeWorkspacesApi } from './shared/workspace'
import type { OfficeBrowserApi } from './shared/browserView'
import type { OfficeLinksApi } from './shared/messageLink'

declare global {
  interface Window {
    office: OfficeApi
    /** 데스크톱 창 상태 (preload — 모바일 빌드에는 없다) */
    officeWindow?: { onShown(cb: (isShown: boolean) => void): () => void; isShown?(): Promise<boolean>; ready?(): void }
    /** 메시지 속 파일·메일·이 PC 주소 링크 열기 (preload — 모바일 빌드에는 없다) */
    officeLinks?: OfficeLinksApi
    /** 바탕화면 비서 다시 불러오기 (데스크톱 앱 창만) */
    officeDeskPet?: { summon(): Promise<void> }
    /** 앱 업데이트 확인 (preload — 모바일 빌드에는 없다) */
    officeUpdate?: OfficeUpdateApi
    /** 직원·랩 파일과 직원 마켓 (preload — 모바일 빌드에는 없다) */
    officePack?: OfficePackApi
    /** 사무실 장면 내보내기 저장 (preload — 모바일 빌드에는 없다) */
    officeScene?: OfficeSceneApi
    /** 피드백에 붙일 최근 오류 기록 (preload — 모바일 빌드에는 없다: 휴대폰은 PC 오류를 보내지 않는다) */
    officeErrors?: OfficeErrorsApi
    /** 직원 브라우저 보기·직접 조작 (preload — 이 PC의 앱 창에만 있다) */
    officeBrowser?: OfficeBrowserApi
    /** 바탕화면 비서 창 통로 (petPreload — 비서 창에만 있다) */
    officePet?: OfficePetApi
    /** 바탕화면 비서 옆 작은 창의 창 조작 (preload — 그 창에만 있다) */
    officePocket?: OfficePocketApi
    /** 안드로이드 셸이 넣는 메시지 통로 (모바일 빌드만, docs/specs/android-bridge.md) */
    OfficeBridge?: { postMessage(text: string): void; onmessage: ((e: { data: string }) => void) | null }
    /** 워크스페이스 목록·전환 (이 PC 창은 추가·수정·삭제까지, 원격 창은 보기·전환만 — 모바일 빌드에는 없다) */
    officeWorkspaces?: OfficeWorkspacesApi
    /** 원격 창(다른 PC 화면) 메시지 통로 (remotePreload — 원격 창에만 있다) */
    officeRemoteBridge?: { postMessage(text: string): void; setOnMessage(cb: ((e: { data: string }) => void) | null): void }
    /** 원격 창의 이 PC OS (remotePreload) */
    officeRemoteShell?: { platform: string }
  }
  // 원격 창 화면 묶음 (forge renderer 'remote_window')
  const REMOTE_WINDOW_VITE_DEV_SERVER_URL: string
  const REMOTE_WINDOW_VITE_NAME: string
  // 모바일 빌드(vite.mobile.config.mts)만 정의한다 — 데스크톱·main 빌드에는 없으니 typeof로 확인하고 읽는다
  const __OFFICE_SHELL__: string | undefined
  const __OFFICE_FILE_BASE__: string | undefined
}
