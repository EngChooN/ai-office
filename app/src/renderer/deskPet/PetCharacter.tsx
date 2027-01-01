import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
  type PointerEvent,
} from "react";
import { useOffice } from "@/store";
import { cn } from "@/lib/utils";
import { EMPTY_SECRETARY } from "@shared/types";
import {
  BUBBLE_MAX,
  canPetMove,
  FLASH_MS,
  greetingFor,
  idleBlinkGap,
  isRubbing,
  isDragMove,
  needsGreeting,
  newReports,
  nextFaceChange,
  petApprovals,
  petLayout,
  petMotionVars,
  PET_FX,
  PET_GREETING,
  PET_IDLE_ANIM,
  PET_RUB,
  petWorkingCount,
  pickBubble,
  pickFace,
  type PetAct,
  type PetAlign,
  type PetBubble,
  type PetFlashFace,
  type RubSample,
} from "@shared/deskPet";
import { newTrouble } from "@shared/petActs";
import { t } from "@shared/i18n";
import { approvalHeadline } from "@shared/approvalEffect";
import { PetSprite } from "./PetSprite";
import { PetBadge, type PetBadgeKind } from "./PetBadge";
import { PetFx } from "./PetFx";
import { usePetClip } from "./usePetClip";

// 캐릭터 창: 캐릭터 그림(PetSprite) + 머리 위 말풍선(PetBadge) + 글자 말풍선 하나. 누르면 작은 창, 끌면 옮기기 (이동 거리로 구분 — shared/deskPet.ts isDragMove)
// 투명한 곳은 클릭이 뒤 창으로 지나가고, 캐릭터·말풍선 위에서만 마우스를 받는다 (setInteractive)
// 동작 그림(평소 동작 6가지 · 결재에 손 흔들기 · 완료에 박수 · 문제에 놀람 · 답 쓰는 중 타자 · 끌면 버둥·놓으면 착지 · 마우스 쳐다보기)은 usePetClip — 도는 동안 정지 그림 대신 보인다
// 움직임(숨쉬기·결재 알림)은 button 안쪽 그림 래퍼에만 준다 — 클릭 영역·말풍선·결재 배지는 제자리 (usePetMotion)
// 표정은 상황에 따라 얼굴 그림을 바꾼다 (usePetFace — 고르는 규칙은 shared/deskPet.ts pickFace)
// 직원이 일을 끝내면(보고가 오면) 기쁨 표정 · '○○ 일 끝났어요' 말풍선 · 작은 창을 열 때까지 초록 ✓ 배지 (useDone)
// 말풍선 세 상태(시안 desktop · pet): '결재 n건'(주황 글자) · '○○ 일 끝났어요' · '생각하는 중…' — 흰 판 + 아래 꼬리
// 움직임 줄이기·투명도 줄이기 설정이면 움직임과 동작 그림을 모두 끈다
// 캐릭터 반응(secretary-window/mix.html, 새 그림 없음): 표정마다 몸짓(data-fx)·머리 옆 표시, 머리 쓰다듬기 → 하트, 끄는 동안 대롱대롱(data-dangle),
// 결재 4건부터 발밑 서류 더미, 6시간 넘게 안 쓰다 켜면 인사 말풍선 (판단은 shared/deskPet.ts 캐릭터 반응, 그리기는 PetFx·index.css)

/** 말풍선을 보여 주는 시간 (대답 중은 끝날 때까지) */
const BUBBLE_MS = 5000;
/** 평소 숨쉬기를 조금 더 보이게 (index.css pet-breathe는 1px — 바탕화면에서 거의 안 보였다). 결재 알림이 이긴다.
 * 평소 숨쉬기 그림이나 동작 그림(data-anim)이 도는 동안은 CSS 숨쉬기를 끈다 */
const LIVE_CSS = `
.pet-motion[data-live]:not([data-act]){animation:pet-breathe-live var(--pet-breathe,2.4s) steps(1,end) infinite}
.pet-motion[data-live][data-anim]:not([data-act]){animation:none}
@keyframes pet-breathe-live{0%{transform:none}27.8%{transform:translateY(calc(-2px * var(--pet-scale,1))) scaleY(1.02)}50%{transform:none}77.8%{transform:scaleY(.97)}}
@media (prefers-reduced-motion: reduce){.pet-motion[data-live]{animation:none!important}}
`;

const pet = () => window.officePet!;

export function PetCharacter() {
  const staff = useOffice((s) => s.staff);
  const secretary = useOffice((s) => s.secretary ?? EMPTY_SECRETARY);
  const approvals = useMemo(() => petApprovals(staff), [staff]);
  const workingCount = petWorkingCount(staff);
  const isLoaded = useOffice((s) => s.isLoaded);

  // 크기는 설정값으로 바로 바뀐다 (창 크기는 main이 같은 스냅샷으로 맞춘다). 캐릭터는 가까운 화면 가장자리 쪽에 선다
  const size = useOffice((s) => s.settings.deskPetSize);
  const layout = petLayout(size);
  const align = useAlign();

  // 방금 끝난 비서 답 — 대답 중이 끝나면 마지막 비서 말을 5초
  const [reply, setReply] = useState<{ text: string; isError: boolean } | null>(
    null,
  );
  const wasBusy = useRef(false);
  const isHidden = usePageHidden();
  const { face, flash, touch } = usePetFace({
    isThinking: secretary.isBusy,
    isWorking: workingCount > 0,
    hasApproval: approvals.length > 0,
    isHidden,
  });
  // 동작 그림이 반응을 부르는 곳보다 뒤에 만들어져 ref로 잇는다
  const react = useRef<ReturnType<typeof usePetClip>["react"]>(() => {});
  useEffect(() => {
    if (wasBusy.current && !secretary.isBusy) {
      const last = [...secretary.messages]
        .reverse()
        .find((m) => m.role === "secretary" && !m.steps);
      if (last) {
        setReply({ text: last.text, isError: Boolean(last.isError) });
        flash(last.isError ? "worried" : "happy");
        if (last.isError) react.current("oops");
      }
    }
    wasBusy.current = secretary.isBusy;
  }, [secretary.isBusy, secretary.messages, flash]);
  // 오랜만에 켜면(또는 화면 잠금을 풀고 돌아오면) 인사 — 대답 말풍선 자리를 빌린다
  const markUsed = useGreeting(isHidden, (text) => {
    setReply({ text, isError: false });
    flash("happy");
  });

  const done = useDone(isLoaded, () => {
    flash("happy");
    react.current("clap");
  });
  // 직원 상태가 '오류'로 바뀐 순간 놀란다
  const trouble = useRef<ReadonlySet<string> | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    const next = newTrouble(trouble.current, staff);
    trouble.current = next.ids;
    if (!next.isNew) return;
    flash("worried");
    react.current("oops");
  }, [staff, isLoaded, flash]);
  // 캐릭터·말풍선을 눌러 작은 창을 열고 닫으면 완료 배지는 본 것으로 친다
  const togglePanel = useCallback(() => {
    done.clearUnread();
    pet().togglePanel();
  }, [done.clearUnread]);
  const drag = useDragOrClick(() => {
    touch();
    markUsed();
  }, togglePanel);
  const motion = usePetMotion(drag.isDragging);
  const clip = usePetClip({
    canMove: motion.canMove,
    isDragging: drag.isDragging,
    isTyping: secretary.isBusy,
    face,
    align,
    layout,
  });
  react.current = clip.react;
  // 머리를 좌우로 문지르면 하트 + 기쁨 (누르지 않고 올려 둔 채 움직일 때만 — 클릭·끌기와 겹치지 않는다)
  const rub = useRub(() => {
    flash("happy");
    markUsed();
  });
  // 새 결재: 들어온 순간 폴짝 두 번(결재 알림), 말풍선 차례가 오면 5초 보여 준다 (대답 중이면 끝난 뒤 한 번)
  const [newApproval, setNewApproval] = useState<{
    count: number;
    title: string;
  } | null>(null);
  const seenIds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    const ids = new Set(approvals.map((a) => a.id));
    // 처음 받은 스냅샷(앱 재시작·캐릭터 켜기)에 이미 대기 중인 결재가 있으면 그 제목도 한 번 보여 준다 (튀어 오르기는 새로 온 결재만)
    const isFirst = !seenIds.current;
    const fresh = isFirst
      ? approvals
      : approvals.filter((a) => !seenIds.current!.has(a.id));
    // 기다리던 결재가 하나라도 처리되면 기뻐한다 (앱·휴대폰 어디서 처리하든)
    const isSettled = [...(seenIds.current ?? [])].some((id) => !ids.has(id));
    seenIds.current = ids;
    if (isSettled) flash("happy");
    if (!approvals.length) return setNewApproval(null);
    if (!fresh.length) return;
    setNewApproval({
      count: approvals.length,
      title: `${approvals[0].staffName} · ${approvalHeadline(approvals[0])}`,
    });
    if (isFirst) return;
    motion.play("alert");
    flash("surprised");
    react.current("wave");
  }, [approvals, isLoaded, motion.play, flash]);

  // 직원 업무: 일하는 인원이 바뀌면 5초
  const [isWorkShown, setWorkShown] = useState(false);
  useEffect(() => {
    setWorkShown(workingCount > 0);
  }, [workingCount]);

  const bubble = pickBubble({
    isBusy: secretary.isBusy,
    reply,
    newApproval,
    done: done.shown,
    workingCount,
    isWorkShown,
  });
  // 보여 준 말풍선은 5초 뒤 접는다 (대답 중은 끝날 때까지). 내용이 바뀌면 5초를 새로 센다
  const kind = bubble?.kind;
  const bubbleKey = bubble ? `${bubble.kind}:${bubbleText(bubble)}` : "";
  useEffect(() => {
    if (!kind || kind === "thinking") return;
    const timer = setTimeout(() => {
      if (kind === "reply") setReply(null);
      else if (kind === "approval") setNewApproval(null);
      else if (kind === "done") done.hide();
      else setWorkShown(false);
    }, BUBBLE_MS);
    return () => clearTimeout(timer);
  }, [kind, bubbleKey]);

  // 표정이 '평소'면 평소 동작 그림이 숨쉬고 깜빡인다 — 그동안 따로 도는 깜빡임은 끈다 (다른 표정은 정지 그림 + CSS 숨쉬기 + 깜빡임)
  const isIdleAnim = motion.isMoving && face === "idle" && !clip.frame;
  const isDangling = drag.isDragging && motion.canMove;
  const idleFrame = useIdleAnim(isIdleAnim);
  const isBlinking = useBlink(
    motion.isMoving && !isIdleAnim && !clip.frame,
    motion.isActing,
  );
  // 생각 중도 글자 말풍선 '생각하는 중…' (시안 세 상태). 결재 대기 '!'·완료 '✓' 말풍선는 글자 말풍선이 떠 있는 동안 접어 둔다 — 머리 위에 두 개가 겹쳐 쌓이지 않게
  const isTextBubble = bubble !== null;
  const badge: PetBadgeKind | null = isTextBubble
    ? null
    : approvals.length
      ? "approval"
      : done.unread
        ? "done"
        : null;
  const badgeLabel =
    badge === "approval"
      ? t("deskPet.badge", { n: approvals.length })
      : t("deskPet.doneBadge", { n: done.unread });

  return (
    <div
      className={cn(
        "flex h-screen w-screen flex-col justify-end overflow-hidden pb-1 select-none",
        align === "left" ? "items-start" : "items-end",
      )}
      style={{ paddingInline: layout.pad }}
    >
      {motion.isMoving && <style>{LIVE_CSS}</style>}
      <Bubble
        bubble={bubble}
        maxWidth={Math.min(BUBBLE_MAX, layout.window.width - layout.pad * 2)}
        onOpen={togglePanel}
      />
      <button
        type="button"
        aria-label={t("deskPet.character")}
        title={t("deskPet.character")}
        className="relative mt-3 cursor-grab touch-none rounded-lg outline-none active:cursor-grabbing"
        onMouseEnter={() => pet().setInteractive(true)}
        onMouseLeave={() => {
          rub.reset();
          if (!drag.isDown()) pet().setInteractive(false);
        }}
        {...drag.handlers}
        onPointerMove={(e) => {
          if (drag.isDown()) drag.handlers.onPointerMove(e);
          else rub.onMove(e);
        }}
      >
        <span
          className="pet-motion pointer-events-none"
          data-act={motion.act ?? undefined}
          // 끄는 동안은 멈추는 대신 대롱대롱 (움직임 줄이기·창이 안 보임이면 그대로 멈춤)
          data-held={motion.isMoving || isDangling ? undefined : ""}
          data-dangle={isDangling ? "" : undefined}
          data-live={motion.isMoving ? "" : undefined}
          data-fx={PET_FX[face].motion ?? undefined}
          data-anim={isIdleAnim || clip.isPlaying ? "" : undefined}
          style={
            {
              "--pet-scale": layout.scale,
              ...petMotionVars(),
            } as React.CSSProperties
          }
          onAnimationEnd={motion.onAnimationEnd}
        >
          {/* 기본 그림은 오른쪽을 본다 — 화면 오른쪽 절반에 서 있으면(align right) 왼쪽(화면 가운데 쪽)을 보게 뒤집는다 */}
          <PetSprite
            face={face}
            isBlinking={isBlinking}
            idleFrame={isIdleAnim ? idleFrame : null}
            clip={clip.frame}
            isFlipped={align === "right"}
            layout={layout}
          />
        </span>
        <PetFx
          face={face}
          heart={rub.heart}
          approvals={approvals.length}
          align={align}
          layout={layout}
          isStill={!motion.canMove}
        />
        {badge && <PetBadge kind={badge} layout={layout} label={badgeLabel} />}
      </button>
      {/* 상태 변화는 화면 읽기 프로그램에 알린다 (색·모양만으로 구별하지 않게) */}
      <span className="sr-only" aria-live="polite">
        {bubble ? bubbleText(bubble) : ""}
      </span>
    </div>
  );
}

function bubbleText(b: NonNullable<PetBubble>) {
  switch (b.kind) {
    case "thinking":
      return t("deskPet.thinking");
    case "reply":
      return b.text;
    case "approval":
      return t("v3desk.bubble.approval", { n: b.count });
    case "done":
      return b.count > 1
        ? t("v3desk.bubble.doneMany", { name: b.staffName, n: b.count - 1 })
        : t("v3desk.bubble.done", { name: b.staffName });
    case "working":
      return t("deskPet.working", { n: b.count });
  }
}

/** 직원 업무 완료: 안 읽은 보고 수가 늘면(main이 보고마다 올린다 — shared/deskPet.ts newReports) 기쁨 표정과 말풍선, 작은 창을 열 때까지 배지 수.
 * 작은 창이 열려 있는 동안 끝난 일은 창의 완료 카드로 이미 보이니 배지에 쌓지 않고, 창이 열리면 배지를 비운다 */
function useDone(isLoaded: boolean, onDone: () => void) {
  const notify = useRef(onDone);
  notify.current = onDone;
  const staff = useOffice((s) => s.staff);
  const counts = useRef<Map<string, number> | null>(null);
  const isPanelVisible = useRef(false);
  const [shown, setShown] = useState<{
    staffName: string;
    count: number;
  } | null>(null);
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!isLoaded) return;
    const r = newReports(counts.current, staff);
    counts.current = r.counts;
    if (!r.done.length) return;
    setShown({ staffName: r.done[0].staffName, count: r.done.length });
    if (!isPanelVisible.current) setUnread((n) => n + r.done.length);
    notify.current();
  }, [staff, isLoaded]);
  useEffect(
    () =>
      pet().onPanelVisible((isVisible) => {
        isPanelVisible.current = isVisible;
        if (isVisible) setUnread(0);
      }),
    [],
  );
  const clearUnread = useCallback(() => setUnread(0), []);
  const hide = useCallback(() => setShown(null), []);
  return { shown, unread, clearUnread, hide };
}

/** 캐릭터가 창의 어느 쪽에 서는지 (main이 옮길 때마다 알려 준다) */
function useAlign() {
  const [align, setAlign] = useState<PetAlign>("right");
  useEffect(() => pet().onAlign(setAlign), []);
  return align;
}

function Bubble({
  bubble,
  maxWidth,
  onOpen,
}: {
  bubble: PetBubble;
  maxWidth: number;
  onOpen: () => void;
}) {
  if (!bubble) return null;
  return (
    <button
      type="button"
      aria-hidden
      tabIndex={-1}
      onMouseEnter={() => pet().setInteractive(true)}
      onMouseLeave={() => pet().setInteractive(false)}
      onClick={onOpen}
      className={cn(
        // 시안 .desktop-pet .bub: 흰 판(다크는 어두운 판) · 모서리 16 · 굵은 글자 · 가운데 · 아래 꼬리
        "relative mb-1 rounded-2xl bg-(--surface) px-3.5 py-2 text-center text-sm leading-5 font-bold text-foreground shadow-[0_4px_12px_rgba(0,0,0,.12)]",
        "after:absolute after:-bottom-1.5 after:left-1/2 after:size-3 after:-translate-x-1/2 after:rotate-45 after:bg-(--surface) after:content-['']",
        bubble.kind === "approval" && "text-(--wait)",
        bubble.kind === "reply" && bubble.isError && "text-(--err)",
        bubble.kind === "reply" && "text-left font-semibold",
      )}
      style={{ maxWidth }}
    >
      <span className="relative line-clamp-2 break-words">{bubbleText(bubble)}</span>
    </button>
  );
}

/** 4~7초마다 120ms 눈 깜빡임. 다른 움직임과 같이 멈춘다 — 움직임 줄이기·창이 안 보임·끄는 중이면 타이머를 걸지 않고 눈을 뜬 채로 둔다 (usePetMotion isMoving).
 * 다른 동작 중이면 다음 차례로 미룬다 */
function useBlink(isMoving: boolean, isActing: boolean) {
  const [isBlinking, setBlinking] = useState(false);
  const acting = useRef(isActing);
  acting.current = isActing;
  useEffect(() => {
    if (!isMoving) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(
        () => {
          if (acting.current) return next();
          setBlinking(true);
          timer = setTimeout(() => {
            setBlinking(false);
            next();
          }, 120);
        },
        4000 + Math.random() * 3000,
      );
    };
    next();
    return () => {
      clearTimeout(timer);
      setBlinking(false);
    };
  }, [isMoving]);
  return isBlinking;
}

/** 평소 동작 장 번호: 숨쉬기 바퀴(PET_IDLE_ANIM.breathe)를 되풀이하다 두세 바퀴에 한 번 깜빡이는 바퀴(blink)를 돈다.
 * 꺼지면(다른 표정·움직임 줄이기·창이 안 보임·끄는 중) 타이머를 걸지 않고 0번(=body-idle)에 멈춘다 */
function useIdleAnim(isOn: boolean) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!isOn) return;
    let timer: ReturnType<typeof setTimeout>;
    let gap = idleBlinkGap(Math.random());
    let cycle: readonly (readonly [number, number])[] = PET_IDLE_ANIM.breathe;
    let i = 0;
    const step = () => {
      const [n, ms] = cycle[i];
      setFrame(n);
      timer = setTimeout(() => {
        if (++i < cycle.length) return step();
        i = 0;
        if (cycle === PET_IDLE_ANIM.blink) {
          cycle = PET_IDLE_ANIM.breathe;
          gap = idleBlinkGap(Math.random());
        } else if (--gap <= 0) cycle = PET_IDLE_ANIM.blink;
        step();
      }, ms);
    };
    step();
    return () => {
      clearTimeout(timer);
      setFrame(0);
    };
  }, [isOn]);
  return frame;
}

/** 누른 채 기준 거리 넘게 움직이면 끌기(창 옮기기), 아니면 클릭(작은 창 열고 닫기) */
function useDragOrClick(onPress: () => void, onClick: () => void) {
  const start = useRef<{ x: number; y: number; isDrag: boolean } | null>(null);
  // 끄는 동안 움직임을 멈추려고 화면에도 알린다 (start는 매 움직임마다 읽는 ref)
  const [isDragging, setDragging] = useState(false);
  const end = (e: PointerEvent<HTMLElement>, isCancel: boolean) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
    if (s.isDrag) pet().dragEnd();
    else if (!isCancel) onClick();
  };
  return {
    isDown: () => start.current !== null,
    isDragging,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (e.button !== 0) return;
        onPress();
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.screenX, y: e.screenY, isDrag: false };
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const s = start.current;
        if (!s) return;
        const dx = e.screenX - s.x;
        const dy = e.screenY - s.y;
        if (!s.isDrag && !isDragMove(dx, dy)) return;
        if (!s.isDrag) {
          s.isDrag = true;
          setDragging(true);
          pet().dragStart();
        }
        pet().dragMove(dx, dy);
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, false),
      onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, true),
      // 키보드(Enter·Space)로 누르면 클릭과 같다 — 포인터 클릭은 위에서 처리하므로 detail 0(키보드)만
      onClick: (e: React.MouseEvent) => {
        if (e.detail === 0) onClick();
      },
    },
  };
}

/** 캐릭터 움직임: 숨쉬기는 CSS가 되풀이하고, 결재 알림(폴짝 두 번)은 play('alert')로.
 * 움직임 줄이기·창이 안 보임·끄는 중이면 모두 멈춘다 (shared/deskPet.ts canPetMove) */
function usePetMotion(isDragging: boolean) {
  // 움직임 줄이기 또는 투명도 줄이기(맥 손쉬운 사용)를 켰으면 움직이지 않는다
  const isReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const isReducedTransparency = useMediaQuery("(prefers-reduced-transparency: reduce)");
  const isReduced = isReducedMotion || isReducedTransparency;
  const isHidden = usePageHidden();
  const isMoving = canPetMove({ isReduced, isHidden, isDragging });
  // 끌기와 상관없이 움직여도 되는지 (끄는 동안 대롱대롱·반응 표시 움직임)
  const canMove = canPetMove({ isReduced, isHidden, isDragging: false });
  const [act, setAct] = useState<PetAct | null>(null);
  const moving = useRef(isMoving);
  moving.current = isMoving;

  const play = useCallback((next: PetAct) => {
    if (moving.current) setAct(next);
  }, []);
  // 멈추면 하던 동작도 거둔다 (다시 움직일 때 반쯤 하던 동작이 이어지지 않게)
  useEffect(() => {
    if (!isMoving) setAct(null);
  }, [isMoving]);

  // 동작 하나가 끝나면 숨쉬기로 돌아간다 (안쪽 그림에서 올라온 이벤트는 거른다)
  const onAnimationEnd = (e: AnimationEvent<HTMLElement>) => {
    if (e.target === e.currentTarget) setAct(null);
  };
  return { act, isActing: act !== null, isMoving, canMove, play, onAnimationEnd };
}

/** 표정: 잠깐 표정(놀람·기쁨·걱정)은 flash로 끝나는 시각을 정하고, 계속되는 표정(생각 중·집중·졸림)은 상태로 고른다.
 * 저절로 바뀔 다음 시각(nextFaceChange)에 타이머 하나만 건다 — 창이 안 보이면 걸지 않고, 다시 보이면 지금 시각으로 다시 고른다.
 * 조는 시간은 결재·대답·직원 작업이 끝난 때나 마지막 표정·누르기부터 센다 (touch) */
function usePetFace(s: {
  isThinking: boolean;
  isWorking: boolean;
  hasApproval: boolean;
  isHidden: boolean;
}) {
  const [until, setUntil] = useState<Record<PetFlashFace, number>>({
    surprised: 0,
    happy: 0,
    worried: 0,
  });
  const [quietSince, setQuietSince] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const isActive = s.isThinking || s.isWorking || s.hasApproval;
  const touch = useCallback(() => {
    const at = Date.now();
    setNow(at);
    setQuietSince(at);
  }, []);
  const flash = useCallback(
    (face: PetFlashFace) => {
      touch();
      setUntil((u) => ({ ...u, [face]: Date.now() + FLASH_MS[face] }));
    },
    [touch],
  );
  useEffect(touch, [isActive, touch]);
  useEffect(() => {
    if (!s.isHidden) setNow(Date.now());
  }, [s.isHidden]);
  const state = {
    now,
    until,
    isThinking: s.isThinking,
    isWorking: s.isWorking,
    hasApproval: s.hasApproval,
    quietSince,
  };
  const next = s.isHidden ? null : nextFaceChange(state);
  useEffect(() => {
    if (next === null) return;
    // 시계가 조금 일찍 깨워도 바뀔 시각에 닿은 것으로 본다 — 안 그러면 next가 그대로라 타이머가 다시 걸리지 않는다
    const timer = setTimeout(
      () => setNow(Math.max(Date.now(), next)),
      Math.max(0, next - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [next]);
  return { face: pickFace(state), flash, touch };
}

/** 쓰다듬기: 누르지 않은 채 머리 위(캐릭터 위쪽 PET_RUB.headRatio)에서 좌우로 문지르면 onRub + 하트 (shared/deskPet.ts countRubs).
 * 머리 아래로 내려가거나 캐릭터 밖으로 나가면 처음부터 다시 센다. 하트는 heartMs 뒤 접는다 (움직임 줄이기에서도 이 타이머로 접힌다) */
function useRub(onRub: () => void) {
  const samples = useRef<RubSample[]>([]);
  const [heart, setHeart] = useState<number | null>(null);
  useEffect(() => {
    if (heart === null) return;
    const timer = setTimeout(() => setHeart(null), PET_RUB.heartMs);
    return () => clearTimeout(timer);
  }, [heart]);
  const reset = useCallback(() => {
    samples.current = [];
  }, []);
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientY - r.top > r.height * PET_RUB.headRatio) return reset();
    const now = Date.now();
    samples.current = [
      ...samples.current.filter((s) => s.t >= now - PET_RUB.windowMs),
      { x: e.clientX, t: now },
    ];
    if (!isRubbing(samples.current)) return;
    reset();
    setHeart(now);
    onRub();
  };
  return { heart, onMove, reset };
}

/** 마지막으로 쓴 시각 (localStorage — 막혀 있거나 깨졌으면 기록 없음으로 본다) */
function readLastUsed(): number | null {
  try {
    const v = Number(localStorage.getItem(PET_GREETING.storageKey));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
}
function writeLastUsed(at: number) {
  try {
    localStorage.setItem(PET_GREETING.storageKey, String(at));
  } catch {
    // 저장 못 해도 인사만 빠진다
  }
}

/** 오랜만에 쓰면 인사 (shared/deskPet.ts needsGreeting): 캐릭터 창이 뜰 때와 다시 보일 때(화면 잠금 해제 등) 마지막으로 쓴 때부터 6시간 넘었으면 onGreet.
 * 쓴 시각은 그때와 누르기·쓰다듬기마다 남긴다 (돌려주는 markUsed) */
function useGreeting(isHidden: boolean, onGreet: (text: string) => void) {
  const greet = useRef(onGreet);
  greet.current = onGreet;
  useEffect(() => {
    if (isHidden) return;
    const now = Date.now();
    if (needsGreeting(readLastUsed(), now))
      greet.current(
        t(`deskPet.greeting.${greetingFor(new Date(now).getHours())}`),
      );
    writeLastUsed(now);
  }, [isHidden]);
  return useCallback(() => writeLastUsed(Date.now()), []);
}

/** 창이 안 보이는지 (화면 잠금·가려짐 등 — 캐릭터를 끄면 창 자체가 없어진다) */
function usePageHidden() {
  const [isHidden, setHidden] = useState(
    () => document.visibilityState === "hidden",
  );
  useEffect(() => {
    const onChange = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return isHidden;
}

function useMediaQuery(query: string) {
  const [isOn, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setOn(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return isOn;
}
