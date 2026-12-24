/** 늦게 불러오는 화면 파일을 받지 못한 오류인지 (크로미움·사파리·파이어폭스 문구, vite 미리 받기). 아니면 화면을 그리다 난 오류다 */
export const isLoadFailure = (e: unknown) =>
  /dynamically imported module|importing a module script failed|unable to preload css|failed to fetch|load failed|networkerror/i.test(e instanceof Error ? e.message : String(e))
