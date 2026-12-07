/** 글자를 파일로 내려받는다. */
export function downloadText(fileName: string, text: string, type = 'text/markdown') {
  const blob = new Blob([text], {type: `${type};charset=utf-8`});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  // 내려받기가 시작된 뒤에 주소를 놓는다.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 내보낼 파일 이름: 제목에서 파일 이름에 쓸 수 없는 글자를 `_` 로 바꾸고 `.md` 를 붙인다. */
export function markdownFileName(title: string): string {
  const safe = title.replace(/[\\/:*?"<>|]/g, '_').trim();
  return `${safe || 'document'}.md`;
}
