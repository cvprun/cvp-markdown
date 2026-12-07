import {describe, expect, it} from 'vitest';

import {
  collectHeadings,
  collectWikiLinkTargets,
  headingSlug,
  isLeadingTitle,
  inlineToPlainText,
  parseInline,
  parseMarkdown,
  parseSlideDeck,
  splitSlides,
} from '@/lib/markdown';

describe('parseMarkdown blocks', () => {
  it('parses headings with levels', () => {
    const blocks = parseMarkdown('# Title\n\n### Sub');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({type: 'heading', level: 1});
    expect(blocks[1]).toMatchObject({type: 'heading', level: 3});
  });

  it('parses paragraphs and keeps source ranges', () => {
    const blocks = parseMarkdown('line one\nline two\n\nnext');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({type: 'paragraph', sourceStart: 0, sourceEnd: 2});
    expect(blocks[1]).toMatchObject({type: 'paragraph', sourceStart: 3, sourceEnd: 4});
  });

  it('parses fenced code blocks with language', () => {
    const blocks = parseMarkdown('```ts\nconst a = 1;\n```');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({
      type: 'code',
      lang: 'ts',
      code: 'const a = 1;',
    });
  });

  it('parses unterminated fences to the end of input', () => {
    const blocks = parseMarkdown('```\nabc');
    expect(blocks[0]).toMatchObject({type: 'code', code: 'abc'});
  });

  it('parses $$ math blocks', () => {
    const blocks = parseMarkdown('$$\nE = mc^2\n$$');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({type: 'math', tex: 'E = mc^2'});
  });

  it('parses single-line $$ math $$', () => {
    const blocks = parseMarkdown('$$a+b$$');
    expect(blocks[0]).toMatchObject({type: 'math', tex: 'a+b'});
  });

  it('parses block directives with params (embed 준비)', () => {
    const blocks = parseMarkdown('::embed{type=dataset id="abc 123"}');
    expect(blocks[0]).toMatchObject({
      type: 'directive',
      name: 'embed',
      params: {type: 'dataset', id: 'abc 123'},
    });
  });

  it('parses quotes recursively', () => {
    const blocks = parseMarkdown('> # Quoted\n> body');
    expect(blocks).toHaveLength(1);
    const quote = blocks[0];
    if (quote.type !== 'quote') throw new Error('expected quote');
    expect(quote.blocks[0]).toMatchObject({type: 'heading', level: 1});
  });

  it('parses nested lists with checkboxes', () => {
    const blocks = parseMarkdown('- [x] done\n- [ ] todo\n  - child');
    expect(blocks).toHaveLength(1);
    const list = blocks[0];
    if (list.type !== 'list') throw new Error('expected list');
    expect(list.items[0].checked).toBe(true);
    expect(list.items[1].checked).toBe(false);
    expect(list.items[1].subList?.items[0].checked).toBeNull();
  });

  it('parses ordered lists with start number', () => {
    const blocks = parseMarkdown('3. three\n4. four');
    const list = blocks[0];
    if (list.type !== 'list') throw new Error('expected list');
    expect(list.ordered).toBe(true);
    expect(list.start).toBe(3);
    expect(list.items).toHaveLength(2);
  });

  it('parses tables with alignment', () => {
    const blocks = parseMarkdown('| a | b |\n|:--|--:|\n| 1 | 2 |');
    const table = blocks[0];
    if (table.type !== 'table') throw new Error('expected table');
    expect(table.align).toEqual(['left', 'right']);
    expect(table.header).toHaveLength(2);
    expect(table.rows).toHaveLength(1);
  });

  it('parses horizontal rules', () => {
    expect(parseMarkdown('---')[0]).toMatchObject({type: 'hr'});
  });
});

describe('parseInline', () => {
  it('parses strong, em and del', () => {
    const nodes = parseInline('**bold** *it* ~~no~~');
    expect(nodes[0]).toMatchObject({type: 'strong'});
    expect(nodes[2]).toMatchObject({type: 'em'});
    expect(nodes[4]).toMatchObject({type: 'del'});
  });

  it('parses inline code without inner formatting', () => {
    const nodes = parseInline('`**raw**`');
    expect(nodes).toEqual([{type: 'code', text: '**raw**'}]);
  });

  it('parses links and images', () => {
    const nodes = parseInline('[label](https://x.dev) ![alt](pic.png)');
    expect(nodes[0]).toMatchObject({type: 'link', href: 'https://x.dev'});
    expect(nodes[2]).toMatchObject({type: 'image', src: 'pic.png', alt: 'alt'});
  });

  it('parses wikilinks with optional label', () => {
    const nodes = parseInline('[[Home]] [[Home|첫 페이지]]');
    expect(nodes[0]).toMatchObject({type: 'wikilink', target: 'Home', label: 'Home'});
    expect(nodes[2]).toMatchObject({
      type: 'wikilink',
      target: 'Home',
      label: '첫 페이지',
    });
  });

  it('parses inline math', () => {
    const nodes = parseInline('상수 $e^{i\\pi}$ 입니다');
    expect(nodes[1]).toMatchObject({type: 'math', tex: 'e^{i\\pi}'});
  });

  it('parses badges with default color', () => {
    const nodes = parseInline(':badge[build|passing|green] :badge[v|1.0]');
    expect(nodes[0]).toMatchObject({
      type: 'badge',
      label: 'build',
      message: 'passing',
      color: 'green',
    });
    expect(nodes[2]).toMatchObject({type: 'badge', color: 'blue'});
  });

  it('parses autolinks', () => {
    const nodes = parseInline('see https://cvp.run now');
    expect(nodes[1]).toMatchObject({type: 'link', href: 'https://cvp.run'});
  });

  it('respects escapes', () => {
    expect(inlineToPlainText(parseInline('\\*not em\\*'))).toBe('*not em*');
  });
});

describe('splitSlides', () => {
  it('splits on horizontal rules and drops empty slides', () => {
    expect(splitSlides('# A\n\n본문\n\n---\n\n# B')).toEqual(['# A\n\n본문', '# B']);
  });

  it('does not split inside code fences', () => {
    const slides = splitSlides('# A\n\n```\n---\n```\n\n---\n\n# B');
    expect(slides).toHaveLength(2);
    expect(slides[0]).toContain('---');
    expect(slides[1]).toBe('# B');
  });

  it('returns a single slide when there is no separator', () => {
    expect(splitSlides('# Only')).toEqual(['# Only']);
  });

  it('returns an empty array for blank input', () => {
    expect(splitSlides('   \n\n')).toEqual([]);
  });
});

describe('parseMarkdown slide syntax hiding', () => {
  it('hides slide frontmatter blocks in document view', () => {
    const blocks = parseMarkdown(
      '---\nlayout: cover\ntransition: fade\n---\n\n# Cover'
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({type: 'heading', level: 1});
  });

  it('keeps --- horizontal rules that are not frontmatter', () => {
    const blocks = parseMarkdown('# A\n\n---\n\n# B');
    expect(blocks.map(block => block.type)).toEqual(['heading', 'hr', 'heading']);
  });

  it('does not treat unrecognized key blocks as frontmatter', () => {
    // 인식 키가 없으면 일반 문서(hr + 문단 + hr)로 렌더된다
    const blocks = parseMarkdown('---\nAuthor: Jane\nDate: 2026\n---');
    expect(blocks.map(block => block.type)).toEqual(['hr', 'paragraph', 'hr']);
  });

  it('hides HTML comment blocks so presenter notes never render', () => {
    const blocks = parseMarkdown('# A\n\n<!-- 발표자 노트 -->');
    expect(blocks.map(block => block.type)).toEqual(['heading']);
  });

  it('hides a multi-line comment block', () => {
    const blocks = parseMarkdown('# A\n\n<!--\n노트\n-->\n\n본문');
    expect(blocks.map(block => block.type)).toEqual(['heading', 'paragraph']);
  });

  it('keeps an unclosed comment visible instead of swallowing the document', () => {
    const blocks = parseMarkdown('# A\n\n<!-- 열고 안 닫음\n\n본문');
    expect(blocks.map(block => block.type)).toEqual([
      'heading',
      'paragraph',
      'paragraph',
    ]);
  });

  it('hides the ::right:: column separator', () => {
    const blocks = parseMarkdown('left side\n\n::right::\n\nright side');
    expect(blocks.map(block => block.type)).toEqual(['paragraph', 'paragraph']);
  });
});

describe('parseSlideDeck', () => {
  it('defaults the first slide to cover and the rest to default', () => {
    const deck = parseSlideDeck('# Title\n\n---\n\n# Body');
    expect(deck.slides).toHaveLength(2);
    expect(deck.slides[0].config.layout).toBe('cover');
    expect(deck.slides[1].config.layout).toBe('default');
  });

  it('parses per-slide frontmatter and strips it from content', () => {
    const deck = parseSlideDeck(
      '---\nlayout: cover\n---\n\n# Cover\n\n---\nlayout: two-cols\n---\n\n# Two'
    );
    expect(deck.slides).toHaveLength(2);
    expect(deck.slides[0].config.layout).toBe('cover');
    expect(deck.slides[0].content).toBe('# Cover');
    expect(deck.slides[1].config.layout).toBe('two-cols');
    expect(deck.slides[1].content).toBe('# Two');
  });

  it('reads deck transition from the first slide and lets slides override it', () => {
    const deck = parseSlideDeck(
      '---\ntransition: fade\n---\n\n# One\n\n---\ntransition: zoom\n---\n\n# Two'
    );
    expect(deck.config.transition).toBe('fade');
    expect(deck.slides[0].config.transition).toBe('fade');
    expect(deck.slides[1].config.transition).toBe('zoom');
  });

  it('falls back to the default transition when the first slide has none', () => {
    const deck = parseSlideDeck('# One');
    expect(deck.config.transition).toBe('slide-left');
    expect(deck.slides[0].config.transition).toBeUndefined();
  });

  it('keeps background/image/class and preserves unknown keys in raw', () => {
    const deck = parseSlideDeck(
      '---\nlayout: image-right\nimage: /pic.png\nbackground: "#111"\nclass: text-center\ntheme: seriph\n---\n\n# S'
    );
    const config = deck.slides[0].config;
    expect(config).toMatchObject({
      layout: 'image-right',
      image: '/pic.png',
      background: '#111',
      class: 'text-center',
    });
    expect(config.raw.theme).toBe('seriph');
  });

  it('parses the fit flag (undefined by default, false-ish disables)', () => {
    expect(parseSlideDeck('# a').slides[0].config.fit).toBeUndefined();
    expect(parseSlideDeck('---\nfit: false\n---\n\n# a').slides[0].config.fit).toBe(
      false
    );
    expect(
      parseSlideDeck('---\nfit: off\nlayout: center\n---\n\n# a').slides[0].config.fit
    ).toBe(false);
    expect(parseSlideDeck('---\nfit: true\n---\n\n# a').slides[0].config.fit).toBe(
      true
    );
  });

  it('ignores unknown layout/transition values (falls back to defaults)', () => {
    const deck = parseSlideDeck('---\nlayout: bogus\ntransition: warp\n---\n\n# S');
    expect(deck.slides[0].config.layout).toBe('cover');
    expect(deck.slides[0].config.transition).toBeUndefined();
  });

  it('does not split on --- inside code fences', () => {
    const deck = parseSlideDeck('# A\n\n```\n---\n```\n\n---\n\n# B');
    expect(deck.slides).toHaveLength(2);
    expect(deck.slides[0].content).toContain('---');
  });

  it('does not treat unrecognized key blocks as frontmatter', () => {
    const deck = parseSlideDeck('Author: Jane\nDate: 2026\n\n---\n\n# B');
    expect(deck.slides).toHaveLength(2);
    expect(deck.slides[0].content).toBe('Author: Jane\nDate: 2026');
    expect(deck.slides[0].config.layout).toBe('cover');
  });
});

describe('parseSlideDeck presenter notes', () => {
  it('lifts a trailing HTML comment into notes and out of the body', () => {
    const deck = parseSlideDeck('# Slide\n\n본문\n\n<!-- 여기서 천천히 -->');
    expect(deck.slides[0].notes).toBe('여기서 천천히');
    expect(deck.slides[0].content).toBe('# Slide\n\n본문');
  });

  it('keeps a comment that sits in the middle of the slide', () => {
    // 본문 중간의 주석은 노트가 아니다 — 걷어 가면 되살릴 방법이 없다.
    const deck = parseSlideDeck('# Slide\n\n<!-- 메모 -->\n\n본문');
    expect(deck.slides[0].notes).toBeUndefined();
    expect(deck.slides[0].content).toBe('# Slide\n\n<!-- 메모 -->\n\n본문');
  });

  it('takes only the last comment when a slide has several', () => {
    const deck = parseSlideDeck('<!-- 위 -->\n\n# Slide\n\n<!-- 아래 -->');
    expect(deck.slides[0].notes).toBe('아래');
    expect(deck.slides[0].content).toBe('<!-- 위 -->\n\n# Slide');
  });

  it('leaves notes undefined when there is no trailing comment', () => {
    expect(parseSlideDeck('# Slide').slides[0].notes).toBeUndefined();
  });

  it('supports a slide that is nothing but notes', () => {
    const deck = parseSlideDeck('<!-- 표지 설명만 -->');
    expect(deck.slides[0].content).toBe('');
    expect(deck.slides[0].notes).toBe('표지 설명만');
  });

  it('handles a multi-line comment', () => {
    const deck = parseSlideDeck('# Slide\n\n<!--\n첫 줄\n둘째 줄\n-->');
    expect(deck.slides[0].notes).toBe('첫 줄\n둘째 줄');
    expect(deck.slides[0].content).toBe('# Slide');
  });

  it('ignores a bare --> that never opened a comment', () => {
    const deck = parseSlideDeck('# Slide\n\n화살표 -->');
    expect(deck.slides[0].notes).toBeUndefined();
    expect(deck.slides[0].content).toBe('# Slide\n\n화살표 -->');
  });
});

describe('collectWikiLinkTargets', () => {
  it('collects targets across nested blocks', () => {
    const blocks = parseMarkdown(
      '# 헤딩 [[A]]\n\n> 인용 [[B]]\n\n- 리스트 [[C]]\n\n| [[D]] |\n|---|\n| [[E]] |'
    );
    expect(collectWikiLinkTargets(blocks).sort()).toEqual(['A', 'B', 'C', 'D', 'E']);
  });
});

describe('제목 id', () => {
  it('소문자로 바꾸고 문장 부호를 빼며 한글은 남긴다', () => {
    expect(headingSlug('Getting Started!')).toBe('getting-started');
    expect(headingSlug('설치 · 설정 (1단계)')).toBe('설치-설정-1단계');
    expect(headingSlug('  여러   칸  ')).toBe('여러-칸');
    expect(headingSlug('?!')).toBe('');
  });

  it('겹치면 -2 · -3 을, 비면 section-<n> 을 쓴다', () => {
    const headings = collectHeadings(
      parseMarkdown('# 소개\n\n## 소개\n\n### 소개\n\n## ???\n\n## 소개-2')
    );
    expect(headings.map(heading => heading.id)).toEqual([
      '소개',
      '소개-2',
      '소개-3',
      'section-4',
      '소개-2-2',
    ]);
  });

  it('인라인 서식이 든 제목은 글자만 쓴다 · 인용 안의 제목은 넣지 않는다', () => {
    const headings = collectHeadings(
      parseMarkdown('## **굵은** `code` [링크](https://a.b)\n\n> ## 인용 제목\n\n본문')
    );
    expect(headings).toEqual([
      {id: '굵은-code-링크', level: 2, text: '굵은 code 링크', blockIndex: 0},
    ]);
  });

  it('첫 1단계 제목이 문서 제목과 같은지 본다', () => {
    expect(isLeadingTitle(parseMarkdown('# 운영 안내\n\n본문'), ' 운영 안내 ')).toBe(
      true
    );
    expect(isLeadingTitle(parseMarkdown('# Guide'), 'guide')).toBe(true);
    expect(isLeadingTitle(parseMarkdown('## 운영 안내'), '운영 안내')).toBe(false);
    expect(isLeadingTitle(parseMarkdown('본문\n\n# 운영 안내'), '운영 안내')).toBe(
      false
    );
    expect(isLeadingTitle(parseMarkdown(''), '운영 안내')).toBe(false);
  });
});
