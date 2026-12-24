// 알림 판(ToastHost·Island)을 누른 것인지 — 열려 있는 창이 "바깥을 눌렀다"로 여기고 닫히지 않게 (창: components/ui/dialog.tsx).
// 알림의 ✕를 누르면 알림이 먼저 사라지고, Radix는 그다음에야 바깥 누름을 알린다. 그때는 누른 자리가 화면에서 떨어져 closest로 찾을 수 없어 누르는 순간 적어 둔다
const pressed = new WeakSet<EventTarget>()

export const markToastPress = (target: EventTarget) => void pressed.add(target)

export const isToastPress = (target: EventTarget | null): boolean =>
  !!target && (pressed.has(target) || !!(target as Partial<Element>).closest?.('[data-toast-host]'))
