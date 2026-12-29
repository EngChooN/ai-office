// 사무실 보기 화면 — 3D 사무실을 켰으면 3D로, 아니면(또는 이 기기에서 못 그리면) 지금 사무실로
import { Component, lazy, Suspense, type ReactNode } from 'react'
import { LoadingNote } from '@/features/today/parts'
import { showToast } from '@/lib/toast'
import { t } from '@shared/i18n'
import { OfficeMap } from './OfficeMap'
import { failOffice3d, useOffice3dMode } from './office3d/office3dMode'

// three.js는 3D를 켠 사람만 받는다
const Office3dView = lazy(() => import('./office3d/Office3dView').then((m) => ({ default: m.Office3dView })))

const handleFail = () => {
  failOffice3d()
  showToast({ title: t('v3office.d3.fail'), kind: 'err' })
}

/** 받지 못했거나 그리다 오류가 나면 예전 사무실로 돌아간다 */
class Office3dBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  componentDidCatch() {
    handleFail()
  }
  render() {
    return this.state.hasError ? null : this.props.children
  }
}

export function OfficePage() {
  const is3d = useOffice3dMode((s) => s.isOn && !s.hasFailed)
  if (!is3d) return <OfficeMap />
  return (
    <Office3dBoundary>
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center">
            <LoadingNote text={t('v3office.loading')} />
          </div>
        }
      >
        <Office3dView onFail={handleFail} />
      </Suspense>
    </Office3dBoundary>
  )
}
