// 결과물 카드의 작은 그림에 넣을 주소를 얻는 길. 이 PC는 결과물 열기를 그대로 쓰고,
// 휴대폰·원격 창은 들어올 때(install.ts) 요청을 아끼는 길(remoteOffice.ts previewArtifact)로 바꿔 끼운다
import type { ArtifactRef } from '@shared/types'

/** 못 만들면 null — 카드는 문서 모양으로 남는다 */
export type PreviewArtifact = (ref: ArtifactRef) => Promise<{ url: string } | null>

let preview: PreviewArtifact = (ref) => window.office.artifactOpen(ref.id)

export const setPreviewArtifact = (fn: PreviewArtifact) => void (preview = fn)
export const previewArtifact: PreviewArtifact = (ref) => preview(ref)
