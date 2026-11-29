// 업무 모드 이니셜 원의 글자 크기 — 원 크기(size-n 또는 size-[Npx])에 맞춘다

/** 클래스에서 원 지름(px)을 읽는다. size-n은 n×4px, size-[Npx]는 N px. 없으면 기본 size-10(40px) */
export function circlePx(className = ''): number {
  const arbitrary = className.match(/(?:^|\s)size-\[(\d+(?:\.\d+)?)px\]/)?.[1]
  if (arbitrary) return Number(arbitrary)
  return Number(className.match(/(?:^|\s)size-(\d+(?:\.\d+)?)(?=\s|$)/)?.[1] ?? 10) * 4
}

/** 원 지름과 글자 수에 맞는 글자 크기 클래스. 20px 이하 원에 두 글자면 9px로 한 줄에 들어가게 한다 */
export function initialTextClass(className = '', text = ''): string {
  const px = circlePx(className)
  if (px >= 48) return 'text-base'
  if (px >= 40) return 'text-sm'
  if (px >= 32) return 'text-xs'
  if (px >= 24) return 'text-[11px]'
  if (px <= 20 && [...text].length >= 2) return 'text-[9px]'
  return 'text-[10px]'
}
