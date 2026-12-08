// 두 방향으로 옮기기 (office-renewal/design-final.md 3단계) — 메인 시작 시 한 번, 트랜잭션 하나. isoMigrate.ts 선례 그대로
// 칸 배치로 옮긴 뒤(schema 2)에만 돈다. 끝나면 플래그 키를 남겨 다시 돌지 않는다. electron을 쓰지 않아 scripts/isoTwoDir.test.mts가 그대로 돌린다

import type { DatabaseSync } from 'node:sqlite'
import { EMPTY_SHOP, type ShopState } from '../shared/economy.ts'
import { toTwoDir } from '../shared/iso/twoDir.ts'

export const TWO_DIR_BACKUP_KEY = 'shop.backup.v2-rot'
/** 두 방향 옮기기 끝 표시 (값은 {at, stowed}) */
export const TWO_DIR_FLAG_KEY = 'shop.schema.v2-rot'

/**
 * DB에서 옮기기 (트랜잭션 하나). 플래그가 없고 shop.schema가 2일 때만: 지금 'shop' JSON을 shop.backup.v2-rot에 보관
 * (이미 있으면 덮어쓰지 않는다 — 가장 처음 것을 지킨다) → 옮긴 shop 저장 → 플래그. 결과 shop을 돌려준다.
 * level은 놓기 검사용 회사 레벨
 */
export function runTwoDirMigration(db: DatabaseSync, opts: { level: number }): ShopState {
  db.exec('BEGIN IMMEDIATE')
  try {
    const shopRow = db.prepare("SELECT value FROM setting WHERE key = 'shop'").get() as { value: string } | undefined
    const shop: ShopState = { ...EMPTY_SHOP, ...(shopRow ? (JSON.parse(shopRow.value) as Partial<ShopState>) : {}) }
    const isDone = db.prepare('SELECT 1 FROM setting WHERE key = ?').get(TWO_DIR_FLAG_KEY) !== undefined
    if (isDone || shop.schema !== 2) {
      db.exec('COMMIT')
      return shop
    }
    const backup = { at: Date.now(), shop: shopRow ? JSON.parse(shopRow.value) : null }
    db.prepare('INSERT OR IGNORE INTO setting (key, value) VALUES (?, ?)').run(TWO_DIR_BACKUP_KEY, JSON.stringify(backup))
    const { grid, stowed } = toTwoDir(shop.grid ?? [], opts.level)
    const next: ShopState = { ...shop, grid }
    db.prepare("INSERT INTO setting (key, value) VALUES ('shop', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(next))
    db.prepare('INSERT OR IGNORE INTO setting (key, value) VALUES (?, ?)').run(TWO_DIR_FLAG_KEY, JSON.stringify({ at: Date.now(), stowed: stowed.map((g) => g.uid) }))
    db.exec('COMMIT')
    return next
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
