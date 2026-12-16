// 매뉴얼·지식 › 서비스 탭 (시안 knowhow-2026 추천안 · 대표 미확인). 옛 '능력 추가' 창의 서비스 연결 탭(ServiceTab)을 이 탭 안에 그대로 두고,
// '목록에 없는 서비스 직접 연결(고급)'은 설정에 있던 연결 관리 창(ToolListDialog)을 여기서 연다. 직원별 켜기·끄기는 그대로 직원 도구 탭
import { useEffect, useState } from 'react'
import { ChevronRightIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IS_REMOTE_SCREEN } from '@/shell'
import { t } from '@shared/i18n'
import type { ServiceView } from '../capability/ServiceTab'
import { ServiceTab } from '../capability/ServiceTab'
import { KnowEmpty, KnowhowPage } from './KnowhowPage'
import { useKnowhowUi } from './knowhowStore'
import { ToolListDialog } from './ToolDialogs'

export function ServicesPage() {
  // null = 불러오는 중, 'failed' = 못 읽음(ServiceTab이 실패 안내·다시 시도를 맡는다)
  const [list, setList] = useState<ServiceView[] | 'failed' | null>(null)
  // 빈 상태에서 '서비스 연결'을 누르면 서비스 카드 목록을 펼친다
  const [isCatalog, setIsCatalog] = useState(false)
  const [focus, setFocus] = useState<{ serviceId?: string; nonce: number } | null>(null)
  const [isAdvOpen, setIsAdvOpen] = useState(false)
  useEffect(() => {
    window.office.serviceList().then(setList, () => setList('failed'))
  }, [])
  // 밖(고장 도우미 다시 로그인 등)에서 연 요청 — 목록을 펼치고 그 서비스 카드를 연다
  const request = useKnowhowUi((s) => s.serviceFocus)
  useEffect(() => {
    if (!request) return
    setFocus(request)
    setIsCatalog(true)
    useKnowhowUi.setState({ serviceFocus: null })
  }, [request])

  const isEmpty = Array.isArray(list) && list.every((v) => v.state === 'disconnected')
  const showCatalog = () => setIsCatalog(true)
  const advanced = !IS_REMOTE_SCREEN && (
    <>
      <Button variant="ghost" className="text-primary -ml-3" onClick={() => setIsAdvOpen(true)}>
        {t('capa.svc.advanced')}
        <ChevronRightIcon />
      </Button>
      <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('knowhow.svc.advNote')}</span>
    </>
  )

  return (
    <KnowhowPage tab="services" primary={{ label: t('knowhow.add.service'), onClick: showCatalog }}>
      {isEmpty && !isCatalog ? (
        <KnowEmpty
          tab="services"
          action={
            <Button size="lg" onClick={showCatalog}>
              <PlusIcon /> {t('knowhow.add.service')}
            </Button>
          }
          extra={advanced}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <ServiceTab key={focus?.nonce ?? 0} focusId={focus?.serviceId} onAdvanced={() => setIsAdvOpen(true)} />
          {!IS_REMOTE_SCREEN && <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('knowhow.svc.advNote')}</span>}
        </div>
      )}
      <ToolListDialog open={isAdvOpen} onOpenChange={setIsAdvOpen} />
    </KnowhowPage>
  )
}
