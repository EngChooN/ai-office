import type { Lab, Staff } from '../../shared/types.ts'

// 경로 입력 시트의 "최근 폴더": 직원 작업 폴더(최근에 상태가 바뀐 순) → 랩 폴더, 중복 없이. 홈 폴더만 쓰는 직원은 뺀다
// PC에 따로 기록하지 않고 스냅샷에 이미 있는 값만 쓴다 (배치안 10절 2번)

export const RECENT_FOLDERS_MAX = 8

export function recentFolders(staff: Pick<Staff, 'cwd' | 'cwdSource' | 'statusSince'>[], labs: Pick<Lab, 'cwd'>[]): string[] {
  const fromStaff = [...staff]
    .filter((s) => s.cwd && s.cwdSource !== 'none')
    .sort((a, b) => (b.statusSince ?? 0) - (a.statusSince ?? 0))
    .map((s) => s.cwd)
  const fromLabs = labs.map((l) => l.cwd).filter((c): c is string => Boolean(c))
  return [...new Set([...fromStaff, ...fromLabs])].slice(0, RECENT_FOLDERS_MAX)
}

export interface RecentFolder {
  path: string
  /** 마지막 폴더 이름 ('homepage') */
  name: string
  /** 이 폴더에서 가장 최근에 일한 직원 (랩 폴더만이면 없음) */
  by?: string
  /** 그 직원의 상태가 마지막으로 바뀐 시각 — '어제 백서버가 씀' */
  at?: number
}

/** 경로 입력 시트의 고르기 목록 (시안 dlg-system path-sheet): 순서는 recentFolders와 같고, 누가 언제 썼는지를 붙인다 */
export function recentFolderEntries(staff: Pick<Staff, 'name' | 'cwd' | 'cwdSource' | 'statusSince'>[], labs: Pick<Lab, 'cwd'>[]): RecentFolder[] {
  return recentFolders(staff, labs).map((path) => {
    const last = staff.filter((s) => s.cwd === path && s.cwdSource !== 'none').sort((a, b) => (b.statusSince ?? 0) - (a.statusSince ?? 0))[0]
    return { path, name: folderName(path), by: last?.name, at: last?.statusSince }
  })
}

/** '/Users/a/projects/homepage/' → 'homepage', 'C:\\work\\site' → 'site' */
export const folderName = (path: string) => path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || path
