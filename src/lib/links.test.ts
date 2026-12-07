import {describe, expect, it} from 'vitest';

import {
  extractWikiLinkKeys,
  WIKI_LINK_KEY_MAX,
  WIKI_LINKS_PER_PAGE_MAX,
  wikiTitleKey,
} from '@/lib/links';
import {collectWikiLinkTargets, parseMarkdown} from '@/lib/markdown';

/** 화면이 링크로 그리는 대상의 키 집합(`extractWikiLinkKeys` 의 대조 기준). */
function renderedKeys(markdown: string): string[] {
  return [
    ...new Set(collectWikiLinkTargets(parseMarkdown(markdown)).map(wikiTitleKey)),
  ];
}

const SAMPLES: Record<string, string> = {
  '코드 펜스': '```js\n[[A]]\n```\n\n~~~\n[[B]]\n~~~\n\n[[C]]',
  '인라인 코드': '`[[A]]` 와 ``[[B]]`` 그리고 [[C]]',
  '표 칸': '| 이름 | 링크 |\n| --- | --- |\n| 하나 | [[A]] |\n| 둘 | [[B|비]] |',
  인용: '> 앞 [[A]]\n> > [[B]]',
  목록: '- [[A]]\n  - [[B]]\n1. [[C|씨]]\n- [ ] [[D]]',
  '표시 글': '[[ 운영 안내 |안내]] [[운영 안내]] [[Guide|g]]',
  '닫히지 않은 괄호': '[[A 와 [[B]] 그리고 [[ ]] [[|x]]',
  수식: '$[[A]]$\n\n$$\n[[B]]\n$$\n\n$$[[C]]$$\n\n[[D]]',
  지시문: '::grid{id=[[A]]}\n\n:badge[[[B]]|x|blue]\n\n[[C]]',
  '링크 · 강조 안': '**[[A]]** [[[B]]](https://x.y) ~~[[C]]~~',
  주석: '<!-- [[A]] -->\n\n[[B]]',
};

describe('extractWikiLinkKeys', () => {
  it.each(Object.entries(SAMPLES))(
    '%s: 화면이 링크로 그리는 대상과 같다',
    (_, text) => {
      expect(new Set(extractWikiLinkKeys(text))).toEqual(new Set(renderedKeys(text)));
    }
  );

  it('코드 · 수식 · 주석 안의 괄호는 세지 않는다', () => {
    expect(extractWikiLinkKeys(SAMPLES['코드 펜스']!)).toEqual(['c']);
    expect(extractWikiLinkKeys(SAMPLES['인라인 코드']!)).toEqual(['c']);
    expect(extractWikiLinkKeys(SAMPLES['수식']!)).toEqual(['d']);
    expect(extractWikiLinkKeys(SAMPLES['주석']!)).toEqual(['b']);
  });

  it('키는 앞뒤 공백을 빼고 소문자로 바꾸며 겹치지 않는다', () => {
    expect(
      extractWikiLinkKeys('[[ Guide ]] [[guide|g]] [[운영 안내]] [[ÉTÉ]]')
    ).toEqual(['guide', '운영 안내', 'été']);
  });

  it('너무 긴 키는 버리고 수에 상한이 있다', () => {
    const long = 'a'.repeat(WIKI_LINK_KEY_MAX + 1);
    expect(extractWikiLinkKeys(`[[${long}]] [[ok]]`)).toEqual(['ok']);
    const many = Array.from(
      {length: WIKI_LINKS_PER_PAGE_MAX + 5},
      (_, i) => `[[p${i}]]`
    );
    expect(extractWikiLinkKeys(many.join(' '))).toHaveLength(WIKI_LINKS_PER_PAGE_MAX);
  });
});
