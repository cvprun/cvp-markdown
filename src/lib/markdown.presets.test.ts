import {describe, expect, it} from 'vitest';

import {
  collectWikiLinkTargets,
  inlineToPlainText,
  isSafeHref,
  MARKDOWN_PRESETS,
  type MarkdownBlock,
  type MarkdownOptions,
  parseInline as parseInlineWith,
  parseMarkdown as parseMarkdownWith,
} from '@/lib/markdown';

/**
 * 프리셋 동등성 시험. office.cvp.run 의 파서와 함께 자란 사본 셋의 시험을 프리셋을 준 채로 옮겨, 같은 파서가
 * 세 사본의 동작을 내는지 본다(docs/guides/origin.md "사본 사이의 차이").
 *
 * - files.cvp.run `src/react-app/lib/markdown.test.ts` → `wiki`
 * - chat.cvp.run `src/react-app/lib/markdown.test.ts` → `chat`
 * - meet.cvp.run `src/react-app/lib/markdown.test.ts` → `plain`
 *
 * 시험 몸통은 글자를 고치지 않았다. meet 의 시험만 두 가지를 맞췄다: meet 의 블록에는 원문 줄 범위가 없어
 * `toEqual` 앞에서 `sourceStart` · `sourceEnd` 를 지우고, `safeHref`(정규화한 주소를 돌려준다)는 같은 판정인
 * `isSafeHref` 로 본다.
 */

function bind(options: MarkdownOptions) {
  return {
    parseMarkdown: (source: string) => parseMarkdownWith(source, options),
    parseInline: (source: string) => parseInlineWith(source, options),
  };
}

/** 블록에서 원문 줄 범위를 지운다(meet 의 블록 모양). */
function withoutSource(blocks: MarkdownBlock[]): unknown[] {
  const strip = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(strip);
    }
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([key]) => key !== 'sourceStart' && key !== 'sourceEnd')
          .map(([key, inner]) => [key, strip(inner)])
      );
    }
    return value;
  };
  return blocks.map(strip);
}

describe('wiki preset (files.cvp.run)', () => {
  const {parseMarkdown, parseInline} = bind(MARKDOWN_PRESETS.wiki);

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
      expect(blocks[0]).toMatchObject({
        type: 'paragraph',
        sourceStart: 0,
        sourceEnd: 2,
      });
      expect(blocks[1]).toMatchObject({
        type: 'paragraph',
        sourceStart: 3,
        sourceEnd: 4,
      });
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

  describe('collectWikiLinkTargets', () => {
    it('collects targets across nested blocks', () => {
      const blocks = parseMarkdown(
        '# 헤딩 [[A]]\n\n> 인용 [[B]]\n\n- 리스트 [[C]]\n\n| [[D]] |\n|---|\n| [[E]] |'
      );
      expect(collectWikiLinkTargets(blocks).sort()).toEqual(['A', 'B', 'C', 'D', 'E']);
    });
  });
});

describe('chat preset (chat.cvp.run)', () => {
  const {parseMarkdown, parseInline} = bind(MARKDOWN_PRESETS.chat);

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
      expect(blocks[0]).toMatchObject({
        type: 'paragraph',
        sourceStart: 0,
        sourceEnd: 2,
      });
      expect(blocks[1]).toMatchObject({
        type: 'paragraph',
        sourceStart: 3,
        sourceEnd: 4,
      });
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

    it('위키 디렉티브(::grid 등)는 해석하지 않고 보통 문단이다', () => {
      const blocks = parseMarkdown('::grid{id="abc 123"}');
      expect(blocks).toHaveLength(1);
      expect(blocks[0]).toMatchObject({type: 'paragraph'});
      expect(
        inlineToPlainText(
          (blocks[0] as {children: Parameters<typeof inlineToPlainText>[0]}).children
        )
      ).toBe('::grid{id="abc 123"}');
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

    it('위키 링크 [[…]] 는 글자 그대로다', () => {
      const nodes = parseInline('[[Home]] [[Home|첫 페이지]]');
      expect(nodes.every(node => node.type === 'text')).toBe(true);
      expect(inlineToPlainText(nodes)).toBe('[[Home]] [[Home|첫 페이지]]');
    });

    it('parses inline math', () => {
      const nodes = parseInline('상수 $e^{i\\pi}$ 입니다');
      expect(nodes[1]).toMatchObject({type: 'math', tex: 'e^{i\\pi}'});
    });

    it('배지 :badge[…] 는 글자 그대로다', () => {
      const nodes = parseInline(':badge[build|passing|green]');
      expect(inlineToPlainText(nodes)).toBe(':badge[build|passing|green]');
    });

    it('원시 HTML 은 해석하지 않고 글자로 둔다', () => {
      const nodes = parseInline('<img src=x onerror=alert(1)> <b>굵게</b>');
      expect(nodes.every(node => node.type === 'text')).toBe(true);
      expect(inlineToPlainText(nodes)).toBe('<img src=x onerror=alert(1)> <b>굵게</b>');
    });

    it('parses autolinks', () => {
      const nodes = parseInline('see https://cvp.run now');
      expect(nodes[1]).toMatchObject({type: 'link', href: 'https://cvp.run'});
    });

    it('respects escapes', () => {
      expect(inlineToPlainText(parseInline('\\*not em\\*'))).toBe('*not em*');
    });
  });

  describe('parseMarkdown 주석 · 구분선', () => {
    it('앞머리 모양의 --- 블록도 숨기지 않는다(슬라이드 문법을 뺐다)', () => {
      const blocks = parseMarkdown('---\nlayout: cover\n---\n\n# Cover');
      expect(blocks.map(block => block.type)).toEqual([
        'hr',
        'paragraph',
        'hr',
        'heading',
      ]);
    });

    it('keeps --- horizontal rules', () => {
      const blocks = parseMarkdown('# A\n\n---\n\n# B');
      expect(blocks.map(block => block.type)).toEqual(['heading', 'hr', 'heading']);
    });

    it('hides HTML comment blocks', () => {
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
  });
});

describe('plain preset (meet.cvp.run)', () => {
  const plain = bind(MARKDOWN_PRESETS.plain);
  const parseInline = plain.parseInline;
  const parseMarkdown = (source: string) =>
    withoutSource(plain.parseMarkdown(source)) as MarkdownBlock[];

  describe('parseMarkdown', () => {
    it('요약 모양(제목 · 체크리스트 · 중첩 목록 · 표)을 읽는다', () => {
      const blocks = parseMarkdown(
        [
          '## 요약',
          '',
          '회의를 **정리**했다.',
          '',
          '- [ ] Ada: 배포',
          '- [x] Grace: 검토',
          '  - 세부',
          '',
          '| 항목 | 담당 |',
          '| :--- | ---: |',
          '| 배포 | Ada |',
        ].join('\n')
      );

      expect(blocks.map(block => block.type)).toEqual([
        'heading',
        'paragraph',
        'list',
        'table',
      ]);
      expect(blocks[0]).toMatchObject({
        level: 2,
        children: [{type: 'text', text: '요약'}],
      });
      expect(blocks[2]).toMatchObject({
        ordered: false,
        items: [
          {checked: false, children: [{type: 'text', text: 'Ada: 배포'}]},
          {checked: true, subList: {items: [{checked: null}]}},
        ],
      });
      expect(blocks[3]).toMatchObject({
        align: ['left', 'right'],
        rows: [[[{text: '배포'}], [{text: 'Ada'}]]],
      });
    });

    it('코드 블록 · 인용 · 수평선 · 번호 목록을 읽는다', () => {
      const blocks = parseMarkdown(
        '```ts\nconst a = 1;\n```\n> 인용\n\n---\n\n3. 셋\n4. 넷'
      );
      expect(blocks).toEqual([
        {type: 'code', lang: 'ts', code: 'const a = 1;'},
        {
          type: 'quote',
          blocks: [{type: 'paragraph', children: [{type: 'text', text: '인용'}]}],
        },
        {type: 'hr'},
        expect.objectContaining({type: 'list', ordered: true, start: 3}),
      ]);
    });

    it('HTML 주석은 숨기고 나머지 HTML 은 글자로 둔다', () => {
      const blocks = parseMarkdown('<!-- 숨김 -->\n<script>alert(1)</script>');
      expect(blocks).toEqual([
        {
          type: 'paragraph',
          children: [{type: 'text', text: '<script>alert(1)</script>'}],
        },
      ]);
    });

    it('CRLF 줄바꿈도 읽는다', () => {
      expect(parseMarkdown('# A\r\n\r\nB').map(block => block.type)).toEqual([
        'heading',
        'paragraph',
      ]);
    });
  });

  describe('parseInline', () => {
    it('강조 · 취소선 · 코드 · 링크 · 자동 링크 · 이스케이프를 읽는다', () => {
      expect(
        parseInline('**굵게** _기울임_ ~~취소~~ `코드` [링크](https://a.example) \\*')
      ).toEqual([
        {type: 'strong', children: [{type: 'text', text: '굵게'}]},
        {type: 'text', text: ' '},
        {type: 'em', children: [{type: 'text', text: '기울임'}]},
        {type: 'text', text: ' '},
        {type: 'del', children: [{type: 'text', text: '취소'}]},
        {type: 'text', text: ' '},
        {type: 'code', text: '코드'},
        {type: 'text', text: ' '},
        {
          type: 'link',
          href: 'https://a.example',
          children: [{type: 'text', text: '링크'}],
        },
        {type: 'text', text: ' *'},
      ]);
      expect(parseInline('see https://b.example/x')).toEqual([
        {type: 'text', text: 'see '},
        {
          type: 'link',
          href: 'https://b.example/x',
          children: [{type: 'text', text: 'https://b.example/x'}],
        },
      ]);
    });

    it('이미지는 외부 주소를 남기지 않고 대체 글자만 남긴다', () => {
      expect(parseInline('![추적](https://evil.example/p.png)')).toEqual([
        {type: 'text', text: '추적'},
      ]);
    });
  });

  describe('isSafeHref (meet 의 safeHref 와 같은 판정)', () => {
    it.each([
      ['https://a.example', 'https://a.example'],
      ['HTTP://a.example', 'HTTP://a.example'],
      ['mailto:a@example.com', 'mailto:a@example.com'],
      ['javascript:alert(1)', null],
      [' JavaScript:alert(1)', null],
      ['data:text/html,x', null],
      ['/relative', null],
    ])('%s → %s', (href, expected) => {
      expect(isSafeHref(href)).toBe(expected !== null);
    });
  });
});

describe('MarkdownOptions', () => {
  const types = (blocks: MarkdownBlock[]) => blocks.map(block => block.type);

  it('reads everything when no options are given, like the wiki preset', () => {
    const source =
      '---\nlayout: cover\n---\n\n# A [[B]] :badge[x|y] $c$\n\n::grid{id=1}';
    expect(parseMarkdownWith(source)).toEqual(
      parseMarkdownWith(source, MARKDOWN_PRESETS.wiki)
    );
    expect(parseMarkdownWith(source, {})).toEqual(parseMarkdownWith(source));
  });

  it('keeps the raw line of a directive', () => {
    expect(parseMarkdownWith('  ::grid{id="a b"}  ')[0]).toMatchObject({
      type: 'directive',
      name: 'grid',
      params: {id: 'a b'},
      raw: '::grid{id="a b"}',
    });
  });

  it('wikiLinks: false leaves [[…]] as text', () => {
    expect(inlineToPlainText(parseInlineWith('[[A|b]]', {wikiLinks: false}))).toBe(
      '[[A|b]]'
    );
    expect(parseInlineWith('[[A|b]]', {wikiLinks: false})[0].type).toBe('text');
  });

  it('badges: false leaves :badge[…] as text', () => {
    expect(parseInlineWith(':badge[a|b|red]', {badges: false})).toEqual([
      {type: 'text', text: ':badge[a|b|red]'},
    ]);
  });

  it('directives: false reads ::name{…} as a paragraph that does not break text', () => {
    expect(types(parseMarkdownWith('text\n::grid{id=1}', {directives: false}))).toEqual(
      ['paragraph']
    );
    expect(types(parseMarkdownWith('text\n::grid{id=1}'))).toEqual([
      'paragraph',
      'directive',
    ]);
  });

  it('math: false leaves $…$ and $$…$$ as text', () => {
    expect(parseInlineWith('a $b$ c', {math: false})).toEqual([
      {type: 'text', text: 'a $b$ c'},
    ]);
    expect(types(parseMarkdownWith('a\n$$\nb\n$$', {math: false}))).toEqual([
      'paragraph',
    ]);
  });

  it("images: 'alt' keeps only the alt text", () => {
    expect(
      parseInlineWith('![그림](https://a.example/p.png)', {images: 'alt'})
    ).toEqual([{type: 'text', text: '그림'}]);
  });

  it('slideSyntax: false shows front matter and ::right:: as text', () => {
    const source = '---\nlayout: cover\n---\n\n# A\n\n::right::\n\nB';
    expect(types(parseMarkdownWith(source))).toEqual(['heading', 'paragraph']);
    expect(types(parseMarkdownWith(source, {slideSyntax: false}))).toEqual([
      'hr',
      'paragraph',
      'hr',
      'heading',
      'paragraph',
      'paragraph',
    ]);
  });

  it('applies the options inside quotes, lists, tables and links', () => {
    const blocks = parseMarkdownWith(
      '> [[A]]\n\n- [[B]]\n\n| x |\n| - |\n| [[C]] |\n\n[**[[D]]**](https://e.example)',
      {wikiLinks: false}
    );
    expect(collectWikiLinkTargets(blocks)).toEqual([]);
    expect(collectWikiLinkTargets(parseMarkdownWith('> [[A]]\n\n- [[B]]'))).toEqual([
      'A',
      'B',
    ]);
  });

  it('does not let the presets be changed', () => {
    expect(Object.isFrozen(MARKDOWN_PRESETS)).toBe(true);
    expect(Object.isFrozen(MARKDOWN_PRESETS.chat)).toBe(true);
  });
});

describe('isSafeHref', () => {
  it.each([
    ['#설치', true],
    ['https://a.example', true],
    ['mailto:a@example.com', true],
    ['javascript:alert(1)', false],
    ['data:text/html,x', false],
    ['/relative', false],
  ])('%s → %s', (href, expected) => {
    expect(isSafeHref(href)).toBe(expected);
  });
});
