/** 홈 → /resume 페이지로 파일+사이트를 넘기기 위한 임시 저장소 */
let pending: { file: File; siteId: string } | null = null;

export function setPendingResume(file: File, siteId: string) {
  pending = { file, siteId };
}

export function consumePendingResume() {
  const data = pending;
  pending = null;
  return data;
}
