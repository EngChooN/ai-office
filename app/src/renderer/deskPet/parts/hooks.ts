import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOffice } from "@/store";
import { everyWhileShown } from "@/lib/visibleInterval";
import type { AutoHandled, ChatMessage, LogEntry } from "@shared/types";
import {
  addSettled,
  pruneSettled,
  settleVanished,
  isPetBlocked,
  type PetApproval,
  type PetDecideResult,
  type PetSettled,
  type PetSettledKind,
} from "@shared/deskPet";
import { t } from "@shared/i18n";
import { NO_LOGS, STAFF_REFRESH_MS, pet, titleOf } from "./common";

// 펼침 창 상태 훅: 자동결재 기록·단체방 글·직원 기록·결재 처리 상태 (PetPanel.tsx에서 옮김)

/** 자동결재가 대신 처리한 기록 (결재함 "자동 처리됨"과 같은 기록 — autoApproveLog). 새 기록이 생기거나 켜고 끌 때 다시 읽는다 */
export function useAutoLog() {
  const counts = useOffice((s) => s.autoApprove.counts);
  const isActive = useOffice((s) => s.autoApprove.isActive);
  const total =
    counts.edit +
    counts.command +
    counts.other +
    counts.answered +
    counts.waited;
  const [log, setLog] = useState<AutoHandled[]>([]);
  useEffect(() => {
    let isLive = true;
    void window.office
      .autoApproveLog()
      .then((l) => isLive && setLog(l))
      .catch(() => {});
    return () => {
      isLive = false;
    };
  }, [total, isActive]);
  return log;
}

/** 단체방 글 (대화방 대화 · 직원 보고 = 완료 카드). 새 글·결재 결과가 올 때(onChat), 보고가 늘거나(안 읽은 보고 수) 창을 열거나 보낸 뒤 다시 읽는다 */
export function useChat(staff: { unreadReports?: number }[], shownCount: number) {
  const reports = staff.reduce((n, s) => n + (s.unreadReports ?? 0), 0);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let isLive = true;
    void window.office
      .chatHistory()
      .then((c) => isLive && setChat(c))
      .catch(() => {});
    return () => {
      isLive = false;
    };
  }, [reports, shownCount, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  // 글이 연달아 오면 한 번만 다시 읽는다
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = window.office.onChat(() => {
      clearTimeout(timer);
      timer = setTimeout(reload, 250);
    });
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [reload]);
  return { chat, reload };
}

const isSameLogs = (a: LogEntry[], b: LogEntry[]) =>
  a.length === b.length && a.every((x, i) => x.id === b[i].id && x.text === b[i].text);

/** 고른 직원의 오늘 기록 (앱 직원 패널과 같은 getRecord). 상태·보고·결재가 바뀌거나 일하는 동안 몇 초마다 다시 읽는다 */
export function useStaffLogs(
  staffId: string | undefined,
  refreshKey: string,
  isWorking: boolean,
) {
  const [logs, setLogs] = useState<{
    staffId: string;
    logs: LogEntry[];
  } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!staffId) return;
    let isLive = true;
    void window.office
      .getRecord(staffId)
      // 몇 초마다 다시 읽어도 기록이 그대로면 다시 그리지 않는다
      .then((r) => isLive && setLogs((prev) => (prev?.staffId === staffId && isSameLogs(prev.logs, r.logs) ? prev : { staffId, logs: r.logs })))
      .catch(() => {});
    return () => {
      isLive = false;
    };
  }, [staffId, refreshKey, tick]);
  useEffect(() => {
    if (!staffId || !isWorking) return;
    // 펼침 창을 닫아(숨겨) 둔 동안은 쉬고, 다시 열면 바로 한 번 읽은 뒤 다시 센다
    return everyWhileShown(() => setTick((n) => n + 1), STAFF_REFRESH_MS, (cb) => pet().onPanelVisible(cb));
  }, [staffId, isWorking]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return {
    logs: logs && logs.staffId === staffId ? logs.logs : NO_LOGS,
    reload,
  };
}

/** 처리 중·실패는 아직 목록에 있는 결재에만 붙는다 (목록을 떠나면 settled가 맡는다) */
export type ItemState = { kind: "busy" } | { kind: "error" };
export type ApprovalActions = ReturnType<typeof useApprovalActions>;

export const SETTLED_LABEL = {
  approved: "deskPet.didApprove",
  rejected: "deskPet.didReject",
  answered: "deskPet.didAnswer",
  skipped: "deskPet.didSkip",
  elsewhere: "deskPet.elsewhere",
} as const satisfies Record<PetSettledKind, string>;
/** 내가 처리했을 때 화면 읽기 프로그램에 알리는 말 */
const DONE_ANNOUNCE = {
  approved: "deskPet.approved",
  rejected: "deskPet.rejected",
  answered: "deskPet.answered",
  skipped: "deskPet.skipped",
} as const;

/** 결재 카드 상태: 처리 중·실패, 목록을 떠난 결재(내가 처리·다른 곳에서 처리됨 — 항목마다 SETTLED_MS 뒤 빠진다) */
export function useApprovalActions(approvals: PetApproval[]) {
  const [states, setStates] = useState<Record<string, ItemState>>({});
  const [settled, setSettled] = useState<PetSettled[]>([]);
  const [announce, setAnnounce] = useState("");
  const prev = useRef<PetApproval[]>([]);
  const busy = useRef(new Set<string>());
  useEffect(() => {
    const before = prev.current;
    prev.current = approvals;
    setSettled((l) =>
      settleVanished(l, before, approvals, busy.current, Date.now()),
    );
    // 목록에서 빠진 결재의 실패 표시는 버린다 (처리 중은 결과가 오면 지운다)
    setStates((st) => {
      const ids = new Set(approvals.map((a) => a.id));
      const kept = Object.entries(st).filter(
        ([id, v]) => ids.has(id) || v.kind === "busy",
      );
      return kept.length === Object.keys(st).length
        ? st
        : Object.fromEntries(kept);
    });
  }, [approvals]);
  // 가장 먼저 끝나는 항목에 맞춰 하나의 타이머로 정리한다 (창을 닫으면 타이머도 정리)
  useEffect(() => {
    if (!settled.length) return;
    const wait = Math.max(
      0,
      Math.min(...settled.map((x) => x.until)) - Date.now(),
    );
    const timer = setTimeout(
      () => setSettled((l) => pruneSettled(l, Date.now())),
      wait,
    );
    return () => clearTimeout(timer);
  }, [settled]);

  /** 결재 승인·반려, 질문 답하기·넘기기를 같은 흐름으로: 처리 중 표시 → 결과(내가 처리·다른 곳에서 처리됨·실패) */
  const run = async (
    a: PetApproval,
    call: () => Promise<PetDecideResult | string>,
    doneKind: keyof typeof DONE_ANNOUNCE,
  ) => {
    busy.current.add(a.id);
    setStates((s) => ({ ...s, [a.id]: { kind: "busy" } }));
    const settle = (kind: PetSettledKind) =>
      setSettled((l) => addSettled(l, a, kind, Date.now()));
    // 처리하는 동안 스냅샷에서 이미 빠졌으면(settleVanished가 건너뛴 경우) 여기서 남긴다
    const isGone = () => !prev.current.some((x) => x.id === a.id);
    try {
      const result = await call();
      if (result === "done") {
        settle(doneKind);
        setAnnounce(t(DONE_ANNOUNCE[doneKind], { title: titleOf(a) }));
      } else if (result === "busy") {
        // 같은 결재를 다른 곳(앱 등)에서 처리하는 중 — 결과는 스냅샷으로 온다
        if (isGone()) settle("elsewhere");
      } else if (result === "already") {
        settle("elsewhere");
        setAnnounce(t("deskPet.already"));
      } else if (isPetBlocked(result)) {
        // 뒤쪽이 허락을 막음 — 결재는 대기 그대로, 까닭을 보여 준다 (이미 처리됨과 다름)
        setAnnounce(result.message);
      } else if (result === "cancelled" || result === "none") {
        // 확인 창에서 취소 (또는 자동 승인할 수 없는 결재) — 카드는 그대로
      } else {
        // 질문이 바뀌어 여기서 답할 수 없게 됨 (tooComplex·invalid 등) — 앱에서 답하도록 실패로 남긴다
        setStates((s) => ({ ...s, [a.id]: { kind: "error" } }));
        setAnnounce(t("deskPet.failed"));
        return;
      }
      setStates(({ [a.id]: _, ...rest }) => rest);
    } catch {
      if (isGone()) settle("elsewhere");
      setStates((s) => ({ ...s, [a.id]: { kind: "error" } }));
      setAnnounce(t("deskPet.failed"));
    } finally {
      busy.current.delete(a.id);
    }
  };
  const decide = (a: PetApproval, allow: boolean) =>
    run(a, () => pet().decide(a.id, allow), allow ? "approved" : "rejected");

  const settledOf = new Map(settled.map((x) => [x.approval.id, x]));
  // 대기 중 + 방금 처리돼 잠시 남겨 둔 결재
  const shown = useMemo(
    () => [
      ...approvals,
      ...settled
        .map((x) => x.approval)
        .filter((g) => !approvals.some((a) => a.id === g.id)),
    ],
    [approvals, settled],
  );
  return { states, settledOf, shown, announce, run, decide };
}
