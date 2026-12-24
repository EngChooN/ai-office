import { SparklesIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'

/** 비서 얼굴: 직원이 아니라 아바타 대신 파란 원 + 반짝이 아이콘 하나 (시안 .secretary-av) */
export function SecretaryFace({ className }: { className?: string }) {
  return (
    <span className={cn('bg-primary text-primary-foreground inline-flex size-8 shrink-0 items-center justify-center rounded-full', className)} role="img" aria-label={t('secretary.name')}>
      <SparklesIcon className="size-[58%]" />
    </span>
  )
}
