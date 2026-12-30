// 바탕화면 비서 펼침 창 대화 흐름: 상대 목록·시간순 섞기·완료 카드·요약 한 줄·완료 감지 단위 테스트 — npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  newReports,
  petWorkingCount,
  pickBubble,
  summaryLine,
  type PetApproval,
} from "../src/shared/deskPet.ts";
import type {
  ChatMessage,
  Lab,
  LogEntry,
  Staff,
  Team,
} from "../src/shared/types.ts";

const person = (id: string, over: Partial<Staff> = {}) =>
  ({
    id,
    kind: "hired",
    name: id,
    role: "역할",
    teamId: null,
    status: "idle",
    approvals: [],
    unreadReports: 0,
    ...over,
  }) as unknown as Staff;
const team = (id: string, over: Partial<Team> = {}) =>
  ({
    id,
    name: `팀${id}`,
    leadId: null,
    kind: "hired",
    color: "",
    ...over,
  }) as Team;
const lab = (id: string, memberIds: string[]) =>
  ({ id, name: `랩${id}`, leadId: null, memberIds }) as unknown as Lab;
const approval = (id: string, staffId: string, createdAt: number) =>
  ({
    id,
    staffId,
    staffName: staffId,
    staffRole: "",
    toolName: "Bash",
    summary: id,
    createdAt,
  }) as PetApproval;

test("요약 한 줄: 마크다운 기호·빈 줄·구분선을 걷어 내고 길면 자른다", () => {
  assert.equal(summaryLine("\n## **결과** 정리\n- 둘째"), "결과 정리");
  assert.equal(summaryLine("---\n> [링크](http://x) 확인"), "링크 확인");
  assert.equal(summaryLine(""), "");
  const long = summaryLine("가".repeat(100));
  assert.equal([...long].length, 81);
  assert.ok(long.endsWith("…"));
});

const log = (id: number, type: LogEntry["type"], text: string) =>
  ({ id, staffId: "a", ts: id, type, text }) as LogEntry;

const msg = (
  id: number,
  from: string,
  over: Partial<ChatMessage> = {},
): ChatMessage => ({ id, ts: id, from, text: `글${id}`, ...over });

test("작업 중 인원: 고용 직원 가운데 working만", () => {
  assert.equal(
    petWorkingCount([
      person("a", { status: "working" }),
      person("b", { status: "waiting" }),
      person("x", { kind: "external", status: "working" }),
    ]),
    1,
  );
});

test("완료 감지: 안 읽은 보고 수가 늘어난 직원만, 첫 스냅샷은 기준만", () => {
  const first = newReports(null, [person("a", { unreadReports: 2 })]);
  assert.deepEqual(first.done, []);
  const next = newReports(first.counts, [
    person("a", { unreadReports: 3 }),
    person("b", { unreadReports: 1 }),
  ]);
  assert.deepEqual(
    next.done.map((d) => d.staffId),
    ["a", "b"],
  );
  // 읽음 처리로 줄어드는 것은 완료가 아니다
  assert.deepEqual(
    newReports(next.counts, [
      person("a", { unreadReports: 0 }),
      person("b", { unreadReports: 1 }),
    ]).done,
    [],
  );
});

test("말풍선: 완료는 새 결재 다음, 직원 업무보다 앞", () => {
  const base = {
    isBusy: false,
    reply: null,
    newApproval: null,
    workingCount: 2,
    isWorkShown: true,
  };
  const done = { staffName: "에이", count: 1 };
  assert.deepEqual(pickBubble({ ...base, done }), {
    kind: "done",
    staffName: "에이",
    count: 1,
  });
  assert.equal(
    pickBubble({ ...base, done, newApproval: { count: 1, title: "t" } })?.kind,
    "approval",
  );
  assert.equal(pickBubble({ ...base, done: null })?.kind, "working");
});
