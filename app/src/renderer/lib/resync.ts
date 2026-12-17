/** 원격 화면(휴대폰·다른 PC 창)이 끊겼다 이어져 놓친 알림이 있을 때 창에 알린다 — 스스로 자료를 들고 있는 화면(메모)이 듣고 새로 읽는다 */
export const RESYNC_EVENT = 'office:resync'
export const tellResync = () => void window.dispatchEvent(new Event(RESYNC_EVENT))
