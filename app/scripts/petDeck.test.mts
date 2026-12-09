// 바탕화면 비서 펼침 창 탭·결재 카드 더미: 더미 순서·나중에·정리·결재 탭 자동 이동·탭 배지 단위 테스트 — npm test
// 설계: docs/audit/pet-panel-tabs-design-park.md §3·§9
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildDeck,
  deferCard,
  petTabBadge,
  petWorkingStaff,
  pruneLater,
  shouldJumpToApprovals,
  type PetApproval,
  type PetCard,
  type PetFeedItem,
} from "../src/shared/deskPet.ts";
import type { Staff } from "../src/shared/types.ts";

type Done = Extract<PetFeedItem, { kind: "done" }>;
const appr = (id: string, createdAt: number, isQuestion = false) =>
  ({
    id,
    staffId: "s1",
    toolName: "Write",
    summary: id,
    createdAt,
    staffName: "김직원",
    staffRole: "개발",
    ...(isQuestion
      ? { questions: [{ question: "어느 쪽?", header: "", multiSelect: false, options: [] }] }
      : {}),
  }) as unknown as PetApproval;
const done = (key: string, at: number): Done => ({
  kind: "done",
  key,
  at,
  staffId: "s1",
  staffName: "김직원",
  summary: "끝",
});
const keys = (deck: PetCard[]) => deck.map((c) => c.key);

test("buildDeck: 결재·질문은 오래된 순, 끝난 일은 그 뒤(오래된 순) · 질문은 kind question", () => {
  const deck = buildDeck(
    [appr("a2", 20), appr("q1", 10, true), appr("a1", 5)],
    [done("d2", 1), done("d1", 0)],
    [],
  );
  assert.deepEqual(keys(deck), ["a1", "q1", "a2", "d1", "d2"]);
  assert.deepEqual(
    deck.map((c) => c.kind),
    ["approval", "question", "approval", "done", "done"],
  );
});

test("buildDeck: '나중에' 누른 카드는 맨 아래로, 누른 순서대로 · 없는 key는 무시", () => {
  const approvals = [appr("a1", 1), appr("a2", 2), appr("a3", 3)];
  assert.deepEqual(keys(buildDeck(approvals, [done("d1", 0)], ["a1"])), ["a2", "a3", "d1", "a1"]);
  assert.deepEqual(keys(buildDeck(approvals, [], ["a2", "a1"])), ["a3", "a2", "a1"]);
  assert.deepEqual(keys(buildDeck(approvals, [], ["gone"])), ["a1", "a2", "a3"]);
});

test("buildDeck: 모두 '나중에'면 누른 순서 그대로 돈다", () => {
  const approvals = [appr("a1", 1), appr("a2", 2)];
  let later: string[] = [];
  later = deferCard(later, "a1");
  later = deferCard(later, "a2");
  assert.deepEqual(keys(buildDeck(approvals, [], later)), ["a1", "a2"]);
  later = deferCard(later, "a1");
  assert.deepEqual(keys(buildDeck(approvals, [], later)), ["a2", "a1"]);
});

test("buildDeck: 빈 입력이면 빈 더미", () => {
  assert.deepEqual(buildDeck([], [], ["a1"]), []);
});

test("deferCard: 맨 뒤에 넣고 중복은 빼며 원래 배열은 바꾸지 않는다", () => {
  const later = ["a1", "a2"];
  assert.deepEqual(deferCard(later, "a3"), ["a1", "a2", "a3"]);
  assert.deepEqual(deferCard(later, "a1"), ["a2", "a1"]);
  assert.deepEqual(later, ["a1", "a2"]);
});

test("pruneLater: 더미에 없는 key를 빼고, 그대로면 같은 배열", () => {
  const deck = buildDeck([appr("a1", 1)], [done("d1", 0)], []);
  const later = ["a1", "d1"];
  assert.equal(pruneLater(later, deck), later);
  assert.deepEqual(pruneLater(["a1", "gone", "d1"], deck), ["a1", "d1"]);
  assert.deepEqual(pruneLater(["a1"], []), []);
});

test("shouldJumpToApprovals: 새 결재·질문이 오고 입력 중이 아니며 다른 탭이면 옮긴다", () => {
  const prev = new Set(["a1"]);
  const next = buildDeck([appr("a1", 1), appr("a2", 2)], [], []);
  const q = buildDeck([appr("a1", 1), appr("q1", 2, true)], [], []);
  assert.equal(shouldJumpToApprovals({ prevKeys: prev, next, tab: "ask", isTyping: false }), true);
  assert.equal(shouldJumpToApprovals({ prevKeys: prev, next, tab: "work", isTyping: false }), true);
  assert.equal(shouldJumpToApprovals({ prevKeys: prev, next: q, tab: "ask", isTyping: false }), true);
});

test("shouldJumpToApprovals: 입력 중·이미 결재 탭·끝난 일만 새로·빠지기만·처음 받은 것은 옮기지 않는다", () => {
  const prev = new Set(["a1", "a2"]);
  const withNew = buildDeck([appr("a1", 1), appr("a2", 2), appr("a3", 3)], [], []);
  assert.equal(shouldJumpToApprovals({ prevKeys: prev, next: withNew, tab: "ask", isTyping: true }), false);
  assert.equal(shouldJumpToApprovals({ prevKeys: prev, next: withNew, tab: "approvals", isTyping: false }), false);
  const doneOnly = buildDeck([appr("a1", 1), appr("a2", 2)], [done("d9", 9)], []);
  assert.equal(shouldJumpToApprovals({ prevKeys: prev, next: doneOnly, tab: "ask", isTyping: false }), false);
  const removed = buildDeck([appr("a1", 1)], [], []);
  assert.equal(shouldJumpToApprovals({ prevKeys: prev, next: removed, tab: "ask", isTyping: false }), false);
  assert.equal(shouldJumpToApprovals({ prevKeys: null, next: withNew, tab: "ask", isTyping: false }), false);
  // '나중에'로 순서만 바뀐 것은 새 카드가 아니다
  const reordered = buildDeck([appr("a1", 1), appr("a2", 2)], [], ["a1"]);
  assert.equal(shouldJumpToApprovals({ prevKeys: prev, next: reordered, tab: "ask", isTyping: false }), false);
});

test("petTabBadge: 결재 + 질문 + 끝난 일 장수, 비면 0(배지 숨김)", () => {
  assert.equal(petTabBadge([]), 0);
  assert.equal(petTabBadge(buildDeck([appr("a1", 1)], [], [])), 1);
  assert.equal(
    petTabBadge(buildDeck([appr("a1", 1), appr("q1", 2, true)], [done("d1", 0), done("d2", 1)], ["a1"])),
    4,
  );
});

test("petWorkingStaff: 일하는 고용 직원만 (외부 직원·쉬는 직원 제외)", () => {
  const s = (id: string, kind: Staff["kind"], status: Staff["status"]) =>
    ({ id, kind, status, name: id, approvals: [] }) as unknown as Staff;
  const list = [s("a", "hired", "working"), s("b", "hired", "idle"), s("c", "external", "working")];
  assert.deepEqual(petWorkingStaff(list).map((x) => x.id), ["a"]);
});
