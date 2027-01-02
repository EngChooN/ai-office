// '한마디로 회사 차리기' 길 — 직원이 아직 없을 때만 보인다 (이미 차린 회사에는 팀 만들기 카드가 있다)
import { useOffice } from '@/store'
import { AiTeamCard } from '../AiTeamDialog'
import { openCompany } from './lifeUi'

export const useHasNoStaff = () => useOffice((s) => s.isLoaded && !s.staff.some((x) => x.kind === 'hired' && !x.isQuick && !x.isPractice))

export function CompanyCard({ onOpen }: { onOpen?: () => void }) {
  if (!useHasNoStaff()) return null
  return (
    <AiTeamCard
      title="company.card.title"
      desc="company.card.desc"
      onOpen={() => {
        onOpen?.()
        openCompany()
      }}
    />
  )
}
