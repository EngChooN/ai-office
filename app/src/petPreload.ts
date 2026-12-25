import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type {
  OfficePetApi,
  PetAlign,
  PetFlashFace,
  PetOpenTarget,
} from "./shared/deskPet";
import type { OfficeLinksApi } from "./shared/messageLink";
import { petPanelGlass } from "./main/petPlatform";

// 바탕화면 비서 창(캐릭터·펼침 창) 전용 preload — 앱 창 preload보다 좁게 연다.
// 사무실 API는 읽기(snapshot·onSnapshot·자동결재 기록·직원 기록·단체방 글)와 말하기(비서·직원 지시·단체방 — 앱과 같은 office:* 처리 함수라 기록이 앱에도 남는다)만,
// 결재는 pet:decide, 질문은 pet:answer·pet:skip(이미 끝난 결재·맞지 않는 질문을 거르는 길)로만 간다

const view =
  new URLSearchParams(location.search).get("view") === "panel"
    ? "panel"
    : "pet";

contextBridge.exposeInMainWorld("office", {
  platform: process.platform,
  snapshot: () => ipcRenderer.invoke("office:snapshot"),
  // 첨부는 받지 않는다 — 보내는 방식(끝나면·지금)만 앱 화면과 같은 자리로
  secretaryAsk: (text: string, _attachments?: unknown, mode?: string) =>
    ipcRenderer.invoke("office:secretaryAsk", text, undefined, mode),
  secretaryCancelQueued: (msgId: number) =>
    ipcRenderer.invoke("office:secretaryCancelQueued", msgId),
  secretaryCancelAsk: (msgId: number) =>
    ipcRenderer.invoke("office:secretaryCancelAsk", msgId),
  secretaryStop: () => ipcRenderer.invoke("office:secretaryStop"),
  interrupt: (staffId: string) =>
    ipcRenderer.invoke("office:interrupt", staffId),
  cancelSent: (staffId: string, ref: unknown) =>
    ipcRenderer.invoke("office:cancelSent", staffId, ref),
  secretaryMergeQueued: () => ipcRenderer.invoke("office:secretaryMergeQueued"),
  secretaryResume: (noticeId: number) =>
    ipcRenderer.invoke("office:secretaryResume", noticeId),
  autoApproveLog: () => ipcRenderer.invoke("office:autoApproveLog"),
  getRecord: (staffId: string) =>
    ipcRenderer.invoke("office:getRecord", staffId),
  chatHistory: () => ipcRenderer.invoke("office:chatHistory"),
  // 첨부는 받지 않는다 (펼침 창은 글만 보낸다) — 앱 화면과 같은 인자 자리에 맞춘다
  instruct: (staffId: string, text: string) =>
    ipcRenderer.invoke("office:instruct", staffId, text),
  // 방·보내는 방식·답장 자리까지 앱 화면과 같게 넘긴다 (형식 검사는 officeHandlers.sendChat)
  sendChat: (
    text: string,
    _attachments: unknown,
    room?: string,
    mode?: string,
    replyTo?: number,
  ) =>
    ipcRenderer.invoke("office:sendChat", text, undefined, room, mode, replyTo),
  onSnapshot: (cb: (payload: unknown) => void) => {
    const listener = (_e: IpcRendererEvent, payload: unknown) => cb(payload);
    ipcRenderer.on("office:onSnapshot", listener);
    return () => {
      ipcRenderer.off("office:onSnapshot", listener);
    };
  },
  onChat: (cb: (payload: unknown) => void) => {
    const listener = (_e: IpcRendererEvent, payload: unknown) => cb(payload);
    ipcRenderer.on("office:onChat", listener);
    return () => {
      ipcRenderer.off("office:onChat", listener);
    };
  },
});

// 화면(React)이 뜨기 전에 온 값도 놓치지 않게 preload가 마지막 값을 들고 있다
let align: PetAlign = "right";
const alignListeners = new Set<(a: PetAlign) => void>();
ipcRenderer.on("pet:align", (_e, a: PetAlign) => {
  align = a;
  for (const cb of alignListeners) cb(a);
});

const pet: OfficePetApi = {
  view,
  hasGlass:
    view === "panel" &&
    petPanelGlass(process.platform, process.getSystemVersion()) !== null,
  setInteractive: (isOn) => ipcRenderer.send("pet:interactive", isOn),
  dragStart: () => ipcRenderer.send("pet:dragStart"),
  dragMove: (dx, dy) => ipcRenderer.send("pet:dragMove", dx, dy),
  dragEnd: () => ipcRenderer.send("pet:dragEnd"),
  togglePanel: () => ipcRenderer.send("pet:togglePanel"),
  closePanel: () => ipcRenderer.send("pet:closePanel"),
  setPanelHeight: (height) => ipcRenderer.send("pet:panelHeight", height),
  openApp: (target: PetOpenTarget) => ipcRenderer.send("pet:openApp", target),
  decide: (approvalId, allow) =>
    ipcRenderer.invoke("pet:decide", approvalId, allow),
  answer: (approvalId, answers) =>
    ipcRenderer.invoke("pet:answer", approvalId, answers),
  skip: (approvalId) => ipcRenderer.invoke("pet:skip", approvalId),
  // ⋯ 메뉴: 자동 승인·일 멈추기 — 확인 창은 main이 띄운다 (office.* 전체를 열지 않는 좁은 통로)
  approveAlways: (approvalId) =>
    ipcRenderer.invoke("pet:approveAlways", approvalId),
  stopWork: (staffId) => ipcRenderer.invoke("pet:stopWork", staffId),
  hide: () => ipcRenderer.send("pet:hide"),
  onPanelVisible: (cb) => {
    const listener = (_e: IpcRendererEvent, isVisible: boolean) =>
      cb(isVisible);
    ipcRenderer.on("pet:panelVisible", listener);
    return () => {
      ipcRenderer.off("pet:panelVisible", listener);
    };
  },
  onPanelShown: (cb) => {
    const listener = () => cb();
    ipcRenderer.on("pet:panelShown", listener);
    return () => {
      ipcRenderer.off("pet:panelShown", listener);
    };
  },
  onFace: (cb) => {
    const listener = (_e: IpcRendererEvent, face: PetFlashFace) => cb(face);
    ipcRenderer.on("pet:face", listener);
    return () => {
      ipcRenderer.off("pet:face", listener);
    };
  },
  onAlign: (cb) => {
    alignListeners.add(cb);
    cb(align);
    return () => {
      alignListeners.delete(cb);
    };
  },
};
contextBridge.exposeInMainWorld("officePet", pet);

// 메시지 속 파일·메일·이 PC 주소 링크 열기 — 다른 PC를 보는 중이면 메일 말고는 열지 않는다 (main/messageLinks)
const links: OfficeLinksApi = {
  open: (href) => ipcRenderer.invoke("link:open", href),
};
contextBridge.exposeInMainWorld("officeLinks", links);
