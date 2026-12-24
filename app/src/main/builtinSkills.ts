// 기본 제공 '문서 만들기' 능력(스킬) 목록 — 폴더 형식은 manuals.ts와 같다(<이름>/SKILL.md, frontmatter name·description)
// 설치(사용자 skills 폴더로 복사)는 승인 흐름이 맡고, 여기서는 원본 위치만 돌려준다
import fs from 'node:fs'
import path from 'node:path'

export interface BuiltinSkill {
  name: string
  description: string
  /** 원본 SKILL.md 위치 */
  file: string
  /** 원본 폴더 (복사 대상) */
  dir: string
}

export const BUILTIN_SKILL_NAMES = ['make-docx', 'make-xlsx', 'make-pptx'] as const

/** 번들 뒤에는 위치가 바뀌니 dir을 고칠 수 있게 둔다 (기본: 번들 옆 builtinSkills/ — 번들에 복사하는 설정은 연결할 때 따로 필요, 시험은 baseDir을 직접 넘긴다) */
export function listBuiltinSkills(baseDir = path.join(typeof __dirname === 'string' ? __dirname : path.join(process.cwd(), 'src', 'main'), 'builtinSkills')): BuiltinSkill[] {
  const out: BuiltinSkill[] = []
  for (const name of BUILTIN_SKILL_NAMES) {
    const dir = path.join(baseDir, name)
    const file = path.join(dir, 'SKILL.md')
    let raw: string
    try {
      raw = fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n')
    } catch {
      continue
    }
    const m = raw.match(/^---\n([\s\S]*?)\n---\n?/)
    if (!m) continue
    const meta = (k: string) => new RegExp(`^${k}:\\s*(.*)$`, 'm').exec(m[1])?.[1]?.trim() ?? ''
    out.push({ name: meta('name') || name, description: meta('description'), file, dir })
  }
  return out
}
