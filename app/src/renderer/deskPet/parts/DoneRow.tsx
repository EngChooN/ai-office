import { useOffice } from "@/store";
import { Face } from "@/features/today/parts";
import { t } from "@shared/i18n";
import { open, type PetDone } from "./common";

/** 새로 끝난 일 한 줄: 얼굴 · '이름 · 결과 요약' — 누르면 앱의 그 직원 대화(보고 원문과 결과물이 있는 곳) */
export function DoneRow({ item, canOpen }: { item: PetDone; canOpen: boolean }) {
  const s = useOffice((st) => st.staff.find((x) => x.id === item.staffId));
  return (
    <button
      type="button"
      disabled={!canOpen}
      aria-label={t("deskPet.openResultOf", { name: item.staffName })}
      onClick={() => open({ kind: "staff", staffId: item.staffId })}
      className="hover:bg-(--fill) focus-visible:outline-(--focus) -mx-2 flex min-w-0 items-center gap-2 rounded-(--r-in) px-2 py-1 text-left outline-none focus-visible:outline-3 focus-visible:outline-solid disabled:opacity-60"
    >
      <Face staff={s} size={20} />
      <span className="min-w-0 flex-1 truncate">
        {item.staffName} · {item.summary || t("deskPet.doneNoSummary")}
      </span>
    </button>
  );
}
