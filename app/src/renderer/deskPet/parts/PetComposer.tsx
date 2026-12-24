import { SecretaryComposer } from "@/features/secretary/SecretaryChat";
import { cn } from "@/lib/utils";
import { useOffice } from "@/store";
import { t } from "@shared/i18n";

/** 펼침 창 입력칸: 보내기는 아이콘 원 대신 '✈ 보내기' 알약 (시안 desktop-pet-panel: 파란 주 버튼). 입력창은 비서 화면과 같은 것이라 여기서만 모양을 바꾼다.
 * 묻기 탭(비서 — onSubmit 없음)·맡기기 탭(직원·대화방)이 같이 쓴다. 창을 열 때 활성 탭의 .pet-composer textarea에 포커스를 준다 */
export function PetComposer({
  placeholder,
  onSubmit,
  onSent,
}: {
  placeholder: string;
  onSubmit?: (text: string) => Promise<unknown>;
  onSent?: () => void;
}) {
  // 비서가 답하는 중이면 '끝나면 보내기 ▾'가 들어오므로 보내기는 아이콘만 — 좁은 창에서 글 쓸 자리를 남긴다
  const hasSendMode = useOffice((s) => !onSubmit && Boolean(s.secretary?.isBusy));
  return (
    <div
      className={cn("pet-composer", !hasSendMode && "[&_.items-end>button:last-child]:w-auto [&_.items-end>button:last-child]:px-4 [&_.items-end>button:last-child]:after:content-(--send-label)")}
      style={{ "--send-label": JSON.stringify(t("secretary.send")) } as React.CSSProperties}
    >
      <SecretaryComposer placeholder={placeholder} onSubmit={onSubmit} onSent={onSent} />
    </div>
  );
}
