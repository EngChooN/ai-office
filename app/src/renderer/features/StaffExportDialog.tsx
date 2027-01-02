import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CheckIcon, DownloadIcon, FolderIcon, FolderOpenIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import type { PackExportFolders } from '@shared/staffPack'
import { t, type TKey } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { Adv, Face, FailBox } from './today/parts'
import { ErrorDetail } from './ErrorDetail'

type FolderChip = 'desktop' | 'documents' | 'downloads'
const CHIPS: { id: FolderChip; label: TKey }[] = [
  { id: 'desktop', label: 'v3hire.folder.desktop' },
  { id: 'documents', label: 'v3hire.folder.documents' },
  { id: 'downloads', label: 'v3hire.folder.downloads' },
]
const baseName = (p: string) => p.split(/[/\\]/).filter(Boolean).pop() ?? p

/** 직원 내보내기 (시안 dlg-hire export): 고용 직원을 여러 명 고르고 파일 하나로 저장한다 (main의 pack:exportStaff).
 * 저장할 곳은 폴더 칩(바탕화면·문서·다운로드) + [다른 폴더 고르기], 파일 이름·경로 직접 쓰기는 '고급'. 실패는 경고창 대신 창 안 상자, 끝나면 앱 알림 */
export function StaffExportDialog({ open, onOpenChange, initialId }: { open: boolean; onOpenChange: (open: boolean) => void; initialId: string | null }) {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const teams = useOffice((s) => s.teams)
  const [picked, setPicked] = useState<string[]>([])
  const [folders, setFolders] = useState<PackExportFolders | null>(null)
  // 고른 저장 폴더: 칩 이름 또는 [다른 폴더 고르기]로 고른 절대 경로
  const [target, setTarget] = useState<string>('desktop')
  const [otherDir, setOtherDir] = useState<string | null>(null)
  const [typedPath, setTypedPath] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 열 때마다 지금 보고 있는 직원부터 고른 상태로 시작한다
  useEffect(() => {
    if (!open) return
    setPicked(initialId ? [initialId] : [])
    setTarget('desktop')
    setOtherDir(null)
    setTypedPath('')
    setError(null)
    void window.officePack?.exportFolders().then(setFolders).catch(() => setFolders(null))
  }, [open, initialId])

  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  const isAll = staff.length > 0 && staff.every((s) => picked.includes(s.id))
  const teamName = (id: string | null) => teams.find((x) => x.id === id)?.name ?? t('hire.team.none')

  const pickOther = async () => {
    const dir = await window.officePack?.pickExportFolder()
    if (!dir) return
    setOtherDir(dir)
    setTarget(dir)
  }
  const typed = typedPath.trim()
  const chipName = (id: string) => {
    const chip = CHIPS.find((c) => c.id === id)
    return chip ? t(chip.label) : baseName(id)
  }
  const saveLabel = typed ? t('v3hire.export.saveHere') : t('v3hire.export.save', { place: chipName(target) })

  const handleSave = async () => {
    setIsBusy(true)
    setError(null)
    try {
      const r = await window.officePack?.exportStaff(picked, typed || target)
      if (!r) return
      if (!r.ok) return setError(r.message)
      showToast({ kind: 'ok', title: r.message, desc: r.path })
      onOpenChange(false)
    } catch {
      setError(t('pack.err.write'))
    } finally {
      setIsBusy(false)
    }
  }

  const chip = (id: string, label: string, title?: string) => {
    const isOn = !typed && target === id
    return (
      <button
        key={id}
        type="button"
        role="radio"
        aria-checked={isOn}
        title={title}
        onClick={() => setTarget(id)}
        className={cn(
          'focus-ring inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold phone:min-h-10 phone:text-base',
          isOn ? 'bg-(--surface) text-(--primary-press) shadow-[inset_0_0_0_2px_var(--primary)] dark:text-primary' : 'bg-(--fill)',
        )}
      >
        <FolderIcon aria-hidden className="size-4 shrink-0" />
        <span className="truncate">{label}</span>
        {isOn && <CheckIcon aria-hidden strokeWidth={3} className="size-4 shrink-0" />}
      </button>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} win={{ w: 560 }}>
      <DialogContent>
        <DialogHeader className="pr-8">
          <DialogTitle>{t('pack.export.title')}</DialogTitle>
          <DialogDescription>{t('v3hire.export.desc')}</DialogDescription>
        </DialogHeader>
        {staff.length === 0 ? (
          <p className="text-muted-foreground rounded-(--r-in) bg-(--surface-2) px-4 py-3 text-sm phone:text-base">{t('v3hire.export.noStaff')}</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] phone:text-base">{t('v3hire.export.count', { n: picked.length, total: staff.length })}</span>
              <Button type="button" size="sm" variant="ghost" className="phone:h-10" onClick={() => setPicked(isAll ? [] : staff.map((s) => s.id))}>
                {isAll ? t('v3hire.export.none') : t('v3hire.export.all')}
              </Button>
            </div>
            <ul className="max-h-64 overflow-y-auto rounded-(--r-in) bg-(--surface-2)">
              {staff.map((s) => {
                const isOn = picked.includes(s.id)
                return (
                  <li key={s.id} className="not-first:border-t not-first:border-(--line)">
                    <label className="flex min-h-14 cursor-pointer items-center gap-2.5 px-3 py-2">
                      <input type="checkbox" checked={isOn} onChange={() => toggle(s.id)} className="size-5 shrink-0 accent-(--primary)" />
                      <Face staff={s} size={32} />
                      <span className="min-w-0 flex-1">
                        <b className="block text-sm leading-5 [overflow-wrap:anywhere] phone:text-base phone:leading-6">{s.name}</b>
                        <span className="text-muted-foreground block text-xs phone:text-sm">
                          {roleLabel(s.role)} · {teamName(s.teamId)}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
            <div className="flex flex-col gap-2">
              <span className="text-muted-foreground text-xs font-bold phone:text-base">{t('v3hire.export.where')}</span>
              <div role="radiogroup" aria-label={t('v3hire.export.where')} className="flex flex-wrap gap-2">
                {CHIPS.map((c) => chip(c.id, t(c.label), folders?.[c.id]))}
                {otherDir && chip(otherDir, baseName(otherDir), otherDir)}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="secondary" onClick={() => void pickOther()}>
                  <FolderOpenIcon /> {t('v3hire.export.pick')}
                </Button>
                <span className="text-muted-foreground text-xs phone:text-base">{t('v3hire.export.safe')}</span>
              </div>
            </div>
            <Adv tag={t('v3hire.tag.adv')} note={t('v3hire.export.pathNote')}>
              <Input
                value={typedPath}
                onChange={(e) => setTypedPath(e.target.value)}
                placeholder={folders ? `${folders.desktop}/staff.json` : 'staff.json'}
                aria-label={t('v3hire.export.pathNote')}
                className="font-mono"
              />
              <span className="text-muted-foreground text-xs phone:text-base">{t('v3hire.export.pathHelp')}</span>
            </Adv>
          </>
        )}
        {error && <FailBox title={t('v3hire.export.failTitle')}><ErrorDetail raw={error} /></FailBox>}
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="button" onClick={() => void handleSave()} disabled={picked.length === 0 || isBusy}>
            <DownloadIcon /> {saveLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
