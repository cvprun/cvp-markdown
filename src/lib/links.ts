import {collectWikiLinkTargets, parseMarkdown} from '@/lib/markdown';

/** 문서 하나에서 `extractWikiLinkKeys` 가 돌려주는 `[[대상]]` 키의 수. 넘는 것은 버린다. */
export const WIKI_LINKS_PER_PAGE_MAX = 500;

/** `extractWikiLinkKeys` 가 받는 키(가리키는 제목을 다듬은 값)의 최대 길이. 넘는 키는 버린다. */
export const WIKI_LINK_KEY_MAX = 256;

/**
 * 역링크 · `[[제목]]` 풀이에 쓰는 제목 키. 앞뒤 공백을 빼고 JS 로 소문자로 바꾼다(SQL 의 `lower` 는
 * ASCII 만 바꾸므로 쓰지 않는다).
 */
export function wikiTitleKey(title: string): string {
  return title.trim().toLowerCase();
}

/**
 * 본문이 가리키는 `[[대상]]` · `[[대상|표시]]` 의 키(겹침 없이, 처음 나온 순서). 화면과 같은
 * 파서(`parseMarkdown`)로 읽으므로 코드 블록 · 인라인 코드 · 수식 · 지시문 안의 괄호는 세지 않는다.
 * `WIKI_LINK_KEY_MAX` 를 넘는 키는 버리고 `WIKI_LINKS_PER_PAGE_MAX` 개까지만 돌려준다.
 */
export function extractWikiLinkKeys(markdown: string): string[] {
  const keys = new Set<string>();
  for (const target of collectWikiLinkTargets(parseMarkdown(markdown))) {
    const key = wikiTitleKey(target);
    if (key !== '' && key.length <= WIKI_LINK_KEY_MAX) {
      keys.add(key);
    }
    if (keys.size >= WIKI_LINKS_PER_PAGE_MAX) {
      break;
    }
  }
  return [...keys];
}
