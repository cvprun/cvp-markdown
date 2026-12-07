/** 문서 끝에 빈 줄 하나를 두고 조각을 붙인다. */
export function appendSnippet(source: string, snippet: string): string {
  const current = source.replace(/\n+$/, '');
  return current === '' ? `${snippet}\n` : `${current}\n\n${snippet}\n`;
}
