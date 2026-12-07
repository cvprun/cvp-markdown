const CLOCK_FORMAT = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * 발표자 보기의 기본 벽시계 글자: 브라우저 언어의 시 · 분. host 는 `SlideDeck` 의 `formatClock` 으로 자기 형식
 * (사용자의 시간대 · 12/24 시간제)을 넘긴다.
 */
export function defaultFormatClock(date: Date): string {
  return CLOCK_FORMAT.format(date);
}
