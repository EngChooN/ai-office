import { useEffect, useRef } from "react";
import { CheckIcon, MessagesSquareIcon, UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { SecretaryFace } from "@/features/secretary/SecretaryFace";
import {
  petTargetKey,
  petTargets,
  type PetTarget,
  type PetTargetOption,
} from "@shared/deskPet";
import { t } from "@shared/i18n";
import { optionName } from "./common";

/** 상대 고르기: 비서 · 직원 · 대화방 (앱의 직원 목록·단체방 탭과 같은 목록) */
export function TargetPicker({
  targets,
  currentKey,
  staff,
  onPick,
  onClose,
}: {
  targets: ReturnType<typeof petTargets>;
  currentKey: string;
  staff: { id: string; role: string; status: string }[];
  onPick: (t: PetTarget) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (
        !ref.current?.contains(e.target as Node) &&
        !(e.target as HTMLElement).closest('[aria-haspopup="menu"]')
      )
        onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);
  // 위·아래 화살표로 항목 사이를 옮긴다
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [
      ...(ref.current?.querySelectorAll<HTMLElement>(
        '[role="menuitemradio"]',
      ) ?? []),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[
      (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
    ]?.focus();
  };
  const item = (o: PetTargetOption, icon: React.ReactNode, sub?: string) => {
    const key = petTargetKey(o.target);
    const isOn = key === currentKey;
    return (
      <button
        key={key}
        type="button"
        role="menuitemradio"
        aria-checked={isOn}
        onClick={() => onPick(o.target)}
        className={cn(
          "hover:bg-accent focus-visible:bg-accent flex w-full items-center gap-2 rounded-(--r-menu-item) px-2 py-1.5 text-left outline-none",
          isOn && "font-semibold",
        )}
      >
        <span className="text-muted-foreground flex size-5 shrink-0 items-center justify-center">
          {icon}
        </span>
        <span className="min-w-0 flex-1 truncate">{optionName(o)}</span>
        {sub && (
          <span className="text-muted-foreground shrink-0 text-xs">{sub}</span>
        )}
        {isOn && (
          <CheckIcon className="text-primary size-4 shrink-0" aria-hidden />
        )}
      </button>
    );
  };
  const group = (label: string, children: React.ReactNode[]) =>
    children.length > 0 && (
      <div
        role="group"
        aria-label={label}
        className="flex flex-col gap-0.5 border-t pt-1.5"
      >
        <p
          className="text-muted-foreground px-2 text-[11px] font-semibold"
          aria-hidden
        >
          {label}
        </p>
        {children}
      </div>
    );
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={t("deskPet.targets")}
      onKeyDown={onKeyDown}
      className="glass-menu text-popover-foreground absolute top-12 right-3 z-20 flex max-h-[60vh] w-64 flex-col gap-1.5 overflow-y-auto rounded-(--r-menu) p-1.5"
    >
      {item(targets.secretary, <SecretaryFace className="size-5" />)}
      {group(
        t("deskPet.groupStaff"),
        targets.staff.map((o) => {
          const s =
            o.target.kind === "staff"
              ? staff.find(
                  (x) => x.id === (o.target as { staffId: string }).staffId,
                )
              : undefined;
          return item(
            o,
            <UserIcon className="size-4" />,
            s?.status === "working" ? t("deskPet.workingNow") : s?.role,
          );
        }),
      )}
      {group(
        t("deskPet.groupRooms"),
        targets.rooms.map((o) =>
          item(o, <MessagesSquareIcon className="size-4" />),
        ),
      )}
    </div>
  );
}
