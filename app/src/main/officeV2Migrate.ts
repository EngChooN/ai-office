// 새 사무실 서랍 이전 (docs/office-new/tech-design.md 4-6·7-2) — 실험 스위치(AI_OFFICE_V2=1)가 켜졌을 때만 메인 시작 시 한 번, 트랜잭션 하나.
// isoMigrate.ts·isoTwoDirMigrate.ts 선례 그대로: 옛 'shop' JSON을 백업 키에 원문 그대로 보관 → grid를 비운 shop 저장 → 'officeV2' 저장.
// 스위치가 꺼져 있으면 아무것도 하지 않는다(옛 사무실 동작 그대로). electron을 쓰지 않아 scripts/officeNewMigrate.test.mts가 그대로 돌린다.
// 주의: 스위치를 켜면 옛 사무실 배치도 서랍으로 들어간다(2.0.0 전환과 같은 동작). 되돌리기는 restoreOfficeMigration

import type { DatabaseSync } from 'node:sqlite'
import { EMPTY_SHOP, type ShopState } from '../shared/economy.ts'
import { migrateShopToOffice, parseOfficeState } from '../shared/officeNew/state.ts'
import type { OfficeState } from '../shared/officeNew/types.ts'

export const OFFICE_V2_KEY = 'officeV2'
/** 값은 {at, raw}: raw = 이전 직전 'shop' 줄의 글자 그대로(없었으면 null) — 되돌릴 때 바이트 그대로 돌려놓는다 */
export const OFFICE_BACKUP_KEY = 'shop.backup.v3-office'

/** 실험 스위치: 환경 변수 AI_OFFICE_V2=1 일 때만 켜짐. 설정 화면·휴대폰에는 노출하지 않는다(2.0.0까지 개발용) */
export function isOfficeV2On(env: Record<string, string | undefined> = process.env): boolean {
  return env.AI_OFFICE_V2 === '1'
}

const UPSERT = 'INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'

/**
 * 서랍 이전 (한 번만). 이미 'officeV2'가 있으면 읽어서 돌려줄 뿐 아무것도 바꾸지 않는다.
 * 'shop' JSON이 망가졌거나 'officeV2' 모양이 틀리면 던지고 ROLLBACK — 아무 키도 바뀌지 않는다
 */
export function runOfficeMigration(db: DatabaseSync): { shop: ShopState; office: OfficeState } {
  db.exec('BEGIN IMMEDIATE')
  try {
    const shopRow = db.prepare("SELECT value FROM setting WHERE key = 'shop'").get() as { value: string } | undefined
    const shop: ShopState = { ...EMPTY_SHOP, ...(shopRow ? (JSON.parse(shopRow.value) as Partial<ShopState>) : {}) }
    const officeRow = db.prepare('SELECT value FROM setting WHERE key = ?').get(OFFICE_V2_KEY) as { value: string } | undefined
    if (officeRow) {
      const office = parseOfficeState(JSON.parse(officeRow.value))
      db.exec('COMMIT')
      return { shop, office }
    }
    db.prepare('INSERT OR IGNORE INTO setting (key, value) VALUES (?, ?)').run(OFFICE_BACKUP_KEY, JSON.stringify({ at: Date.now(), raw: shopRow?.value ?? null }))
    const next = migrateShopToOffice(shop)
    db.prepare(UPSERT).run('shop', JSON.stringify(next.shop))
    db.prepare(UPSERT).run(OFFICE_V2_KEY, JSON.stringify(next.office))
    db.exec('COMMIT')
    return next
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

/**
 * 되돌리기: 백업의 원문을 'shop'에 그대로 쓰고 'officeV2'와 백업 키를 지운다. 백업이 없으면 false(아무것도 안 함).
 * 새 사무실에서 놓은 배치는 사라진다(이전 전 상태로 완전히 돌아감)
 */
export function restoreOfficeMigration(db: DatabaseSync): boolean {
  db.exec('BEGIN IMMEDIATE')
  try {
    const row = db.prepare('SELECT value FROM setting WHERE key = ?').get(OFFICE_BACKUP_KEY) as { value: string } | undefined
    if (!row) {
      db.exec('COMMIT')
      return false
    }
    const { raw } = JSON.parse(row.value) as { raw: string | null }
    if (raw === null) db.prepare("DELETE FROM setting WHERE key = 'shop'").run()
    else db.prepare(UPSERT).run('shop', raw)
    db.prepare('DELETE FROM setting WHERE key IN (?, ?)').run(OFFICE_V2_KEY, OFFICE_BACKUP_KEY)
    db.exec('COMMIT')
    return true
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
