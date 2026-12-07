/**
 * 자체 구현 Markdown 파서 (GFM 서브셋 + 위키 확장).
 *
 * 외부 파서 대신 직접 구현한 이유:
 * - [[위키링크]], :badge[...], ::directive 같은 커스텀 syntax 를 1급으로 지원
 * - 블록마다 소스 라인 범위를 보존해 비주얼 에디터의 블록 단위 편집과 동기화
 *
 * 렌더링은 components/MarkdownView 가 담당한다. 문법은 `MarkdownOptions` 로 줄일 수 있다 — 옵션을 주지
 * 않으면 모든 문법을 읽는다(`MARKDOWN_PRESETS.wiki`). React · DOM 없이 실행된다(Worker · 서버에서도 쓴다).
 */

import type {
  DeckConfig,
  ParsedSlideDeck,
  SlideConfig,
  SlideLayout,
  SlideSource,
  SlideTransition,
} from '@/types/slides';

/**
 * 읽을 문법. 끈 문법은 보통 글자로 남는다. 빠진 칸은 켠 것(`MARKDOWN_PRESETS.wiki`)과 같다.
 */
export interface MarkdownOptions {
  /** `[[제목]]` · `[[제목|글자]]` 를 wikilink 노드로 읽는다. 끄면 글자로 둔다. 기본 true */
  wikiLinks?: boolean;
  /** `:badge[…]` 를 badge 노드로 읽는다. 기본 true */
  badges?: boolean;
  /** `::name{key=value}` 블록 디렉티브를 읽는다. 기본 true */
  directives?: boolean;
  /** `$…$` · `$$…$$` 수식을 읽는다. 기본 true */
  math?: boolean;
  /** 'node' 는 image 노드, 'alt' 는 대체 글자의 text 노드(바깥 주소를 불러오지 않는다). 기본 'node' */
  images?: 'node' | 'alt';
  /** 슬라이드 앞머리 · `::right::` 를 문서 보기에서 숨긴다. 기본 true */
  slideSyntax?: boolean;
}

type ResolvedOptions = Readonly<Required<MarkdownOptions>>;

const WIKI_OPTIONS: ResolvedOptions = Object.freeze({
  wikiLinks: true,
  badges: true,
  directives: true,
  math: true,
  images: 'node',
  slideSyntax: true,
});

const CHAT_OPTIONS: ResolvedOptions = Object.freeze({
  ...WIKI_OPTIONS,
  wikiLinks: false,
  badges: false,
  directives: false,
  slideSyntax: false,
});

const PLAIN_OPTIONS: ResolvedOptions = Object.freeze({
  ...CHAT_OPTIONS,
  math: false,
  images: 'alt',
});

/**
 * 미리 맞춘 옵션. `wiki` 는 모든 문법(기본값과 같다), `chat` 은 위키 전용 문법(위키링크 · 배지 · 디렉티브)과
 * 슬라이드 문법을 뺀 GFM 부분집합 + 수식, `plain` 은 `chat` 에서 수식을 빼고 그림을 대체 글자로 바꾼 것이다
 * (믿지 않는 글을 그릴 때). 세 사본(office · chat · meet)의 동작과 같다(docs/guides/origin.md).
 */
export const MARKDOWN_PRESETS: Readonly<{
  wiki: Readonly<MarkdownOptions>;
  chat: Readonly<MarkdownOptions>;
  plain: Readonly<MarkdownOptions>;
}> = Object.freeze({wiki: WIKI_OPTIONS, chat: CHAT_OPTIONS, plain: PLAIN_OPTIONS});

function resolveOptions(options: MarkdownOptions | undefined): ResolvedOptions {
  if (!options) {
    return WIKI_OPTIONS;
  }
  return {
    wikiLinks: options.wikiLinks ?? true,
    badges: options.badges ?? true,
    directives: options.directives ?? true,
    math: options.math ?? true,
    images: options.images ?? 'node',
    slideSyntax: options.slideSyntax ?? true,
  };
}

export type InlineNode =
  | {type: 'text'; text: string}
  | {type: 'strong'; children: InlineNode[]}
  | {type: 'em'; children: InlineNode[]}
  | {type: 'del'; children: InlineNode[]}
  | {type: 'code'; text: string}
  | {type: 'link'; href: string; children: InlineNode[]}
  | {type: 'image'; src: string; alt: string}
  | {type: 'wikilink'; target: string; label: string}
  | {type: 'math'; tex: string}
  | {type: 'badge'; label: string; message: string; color: string}
  | {type: 'break'};

export type TableAlign = 'left' | 'center' | 'right' | null;

export interface ListItem {
  /** GFM 체크리스트 상태. 일반 리스트 항목은 null. */
  checked: boolean | null;
  children: InlineNode[];
  /** 들여쓰기로 중첩된 하위 리스트. */
  subList?: ListBlock;
}

export interface ListBlock {
  type: 'list';
  ordered: boolean;
  start: number;
  items: ListItem[];
  sourceStart: number;
  sourceEnd: number;
}

export type MarkdownBlock =
  | {
      type: 'heading';
      level: 1 | 2 | 3 | 4 | 5 | 6;
      children: InlineNode[];
      sourceStart: number;
      sourceEnd: number;
    }
  | {type: 'paragraph'; children: InlineNode[]; sourceStart: number; sourceEnd: number}
  | {type: 'code'; lang: string; code: string; sourceStart: number; sourceEnd: number}
  | {type: 'math'; tex: string; sourceStart: number; sourceEnd: number}
  | {type: 'quote'; blocks: MarkdownBlock[]; sourceStart: number; sourceEnd: number}
  | ListBlock
  | {
      type: 'table';
      align: TableAlign[];
      header: InlineNode[][];
      rows: InlineNode[][][];
      sourceStart: number;
      sourceEnd: number;
    }
  | {type: 'hr'; sourceStart: number; sourceEnd: number}
  | {
      /** 임베드 확장용 블록 디렉티브: `::name{key=value ...}` */
      type: 'directive';
      name: string;
      params: Record<string, string>;
      /** 원문 줄(앞뒤 공백 제외). 렌더러가 없는 디렉티브는 이것을 그대로 보인다. */
      raw: string;
      sourceStart: number;
      sourceEnd: number;
    };

const HEADING_RE = /^(#{1,6})\s+(.*)$/;
const HR_RE = /^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
const FENCE_RE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)\s*$/;
const ORDERED_RE = /^(\s*)(\d{1,9})[.)]\s+(.*)$/;
const UNORDERED_RE = /^(\s*)[-*+]\s+(.*)$/;
const TASK_RE = /^\[([ xX])\]\s+(.*)$/;
const TABLE_DELIM_RE = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;
const DIRECTIVE_RE = /^::([a-zA-Z][\w-]*)\s*(?:\{([^}]*)\})?\s*$/;

function parseDirectiveParams(raw: string | undefined): Record<string, string> {
  const params: Record<string, string> = {};
  if (!raw) {
    return params;
  }
  const re = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+))/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw)) !== null) {
    params[match[1]] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return params;
}

function parseTableRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) {
    text = text.slice(1);
  }
  if (text.endsWith('|')) {
    text = text.slice(0, -1);
  }
  const cells: string[] = [];
  let current = '';
  let escaped = false;
  for (const ch of text) {
    if (escaped) {
      current += ch === '|' ? '|' : `\\${ch}`;
      escaped = false;
    } else if (ch === '\\') {
      escaped = true;
    } else if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (escaped) {
    current += '\\';
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlign(line: string): TableAlign[] {
  return parseTableRow(line).map(cell => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return null;
  });
}

interface RawListLine {
  indent: number;
  ordered: boolean;
  start: number;
  checked: boolean | null;
  text: string;
}

function matchListLine(line: string): RawListLine | null {
  const ordered = ORDERED_RE.exec(line);
  if (ordered) {
    return {
      indent: ordered[1].length,
      ordered: true,
      start: parseInt(ordered[2], 10),
      checked: null,
      text: ordered[3],
    };
  }
  const unordered = UNORDERED_RE.exec(line);
  if (unordered) {
    let text = unordered[2];
    let checked: boolean | null = null;
    const task = TASK_RE.exec(text);
    if (task) {
      checked = task[1] !== ' ';
      text = task[2];
    }
    return {indent: unordered[1].length, ordered: false, start: 1, checked, text};
  }
  return null;
}

function buildList(
  lines: RawListLine[],
  from: number,
  to: number,
  sourceStart: number,
  sourceEnd: number,
  options: ResolvedOptions
): ListBlock {
  const baseIndent = lines[0].indent;
  const items: ListItem[] = [];
  let index = from;
  while (index < to) {
    const line = lines[index];
    const item: ListItem = {
      checked: line.checked,
      children: inlineNodes(line.text, options),
    };
    let next = index + 1;
    while (next < to && lines[next].indent > baseIndent) {
      next += 1;
    }
    if (next > index + 1) {
      const subLines = lines.slice(index + 1, next);
      item.subList = buildList(
        subLines,
        0,
        subLines.length,
        sourceStart,
        sourceEnd,
        options
      );
    }
    items.push(item);
    index = next;
  }
  return {
    type: 'list',
    ordered: lines[from].ordered,
    start: lines[from].start,
    items,
    sourceStart,
    sourceEnd,
  };
}

/**
 * 원문을 블록으로 읽는다. 블록마다 원문 줄 범위(`sourceStart` 이상 `sourceEnd` 미만)가 있다.
 * `options` 로 읽을 문법을 줄인다(`MarkdownOptions`).
 */
export function parseMarkdown(
  source: string,
  options?: MarkdownOptions
): MarkdownBlock[] {
  return parseBlocks(source, resolveOptions(options));
}

function parseBlocks(source: string, options: ResolvedOptions): MarkdownBlock[] {
  const lines = source.split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i += 1;
      continue;
    }

    // 슬라이드 프론트매터 / two-cols 슬롯 구분자 — 문서 보기에서는 숨긴다
    if (options.slideSyntax) {
      const frontmatterEnd = matchFrontmatterBlock(lines, i);
      if (frontmatterEnd !== null) {
        i = frontmatterEnd;
        continue;
      }
      if (trimmed === SLIDE_COLUMN_SEPARATOR) {
        i += 1;
        continue;
      }
    }

    // HTML 주석 블록 — 문서 보기에서는 숨긴다. 발표자 노트(슬라이드 끝 주석)가
    // 미리보기에 글자로 새어 나오지 않게 하는 것이 주 목적이다.
    if (trimmed.startsWith('<!--')) {
      const commentEnd = matchCommentBlock(lines, i);
      if (commentEnd !== null) {
        i = commentEnd;
        continue;
      }
    }

    // 코드 펜스 — lang 은 보존되어 렌더 단계의 블록 확장 레지스트리가 해석한다
    const fence = FENCE_RE.exec(line);
    if (fence) {
      const marker = fence[1];
      const lang = fence[2].toLowerCase();
      const start = i;
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith(marker)) {
        body.push(lines[i]);
        i += 1;
      }
      const end = i < lines.length ? i + 1 : i;
      i = end;
      blocks.push({
        type: 'code',
        lang,
        code: body.join('\n'),
        sourceStart: start,
        sourceEnd: end,
      });
      continue;
    }

    // $$ 수식 블록
    if (
      options.math &&
      (trimmed === '$$' ||
        (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 3))
    ) {
      const start = i;
      if (trimmed.length > 3 && trimmed.endsWith('$$')) {
        blocks.push({
          type: 'math',
          tex: trimmed.slice(2, -2).trim(),
          sourceStart: start,
          sourceEnd: i + 1,
        });
        i += 1;
        continue;
      }
      const body: string[] = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== '$$') {
        body.push(lines[i]);
        i += 1;
      }
      const end = i < lines.length ? i + 1 : i;
      i = end;
      blocks.push({
        type: 'math',
        tex: body.join('\n').trim(),
        sourceStart: start,
        sourceEnd: end,
      });
      continue;
    }

    // 블록 디렉티브 (임베드 확장 준비)
    const directive = options.directives ? DIRECTIVE_RE.exec(trimmed) : null;
    if (directive) {
      blocks.push({
        type: 'directive',
        name: directive[1],
        params: parseDirectiveParams(directive[2]),
        raw: trimmed,
        sourceStart: i,
        sourceEnd: i + 1,
      });
      i += 1;
      continue;
    }

    // 헤딩
    const heading = HEADING_RE.exec(trimmed);
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        children: inlineNodes(heading[2].replace(/\s+#+\s*$/, ''), options),
        sourceStart: i,
        sourceEnd: i + 1,
      });
      i += 1;
      continue;
    }

    // 수평선
    if (HR_RE.test(line)) {
      blocks.push({type: 'hr', sourceStart: i, sourceEnd: i + 1});
      i += 1;
      continue;
    }

    // 인용 — 내부는 재귀 파싱
    if (trimmed.startsWith('>')) {
      const start = i;
      const inner: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        inner.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'quote',
        blocks: parseBlocks(inner.join('\n'), options),
        sourceStart: start,
        sourceEnd: i,
      });
      continue;
    }

    // 리스트 — 연속 리스트 라인을 수집해 들여쓰기 트리로 변환
    if (matchListLine(line)) {
      const start = i;
      const rawLines: RawListLine[] = [];
      while (i < lines.length) {
        const matched = matchListLine(lines[i]);
        if (!matched) {
          break;
        }
        rawLines.push(matched);
        i += 1;
      }
      blocks.push(buildList(rawLines, 0, rawLines.length, start, i, options));
      continue;
    }

    // 테이블 — 현재 라인에 | 가 있고 다음 라인이 구분자일 때
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      lines[i + 1].includes('-') &&
      TABLE_DELIM_RE.test(lines[i + 1])
    ) {
      const start = i;
      const header = parseTableRow(line).map(cell => inlineNodes(cell, options));
      const align = parseTableAlign(lines[i + 1]);
      i += 2;
      const rows: InlineNode[][][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(parseTableRow(lines[i]).map(cell => inlineNodes(cell, options)));
        i += 1;
      }
      blocks.push({
        type: 'table',
        align,
        header,
        rows,
        sourceStart: start,
        sourceEnd: i,
      });
      continue;
    }

    // 문단 — 다음 블록 경계까지 연속 라인을 합친다
    const start = i;
    const paragraph: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = lines[i];
      const nextTrimmed = next.trim();
      if (
        nextTrimmed === '' ||
        HEADING_RE.test(nextTrimmed) ||
        HR_RE.test(next) ||
        FENCE_RE.test(next) ||
        nextTrimmed.startsWith('>') ||
        (options.math && nextTrimmed.startsWith('$$')) ||
        (options.slideSyntax && nextTrimmed === SLIDE_COLUMN_SEPARATOR) ||
        (options.directives && DIRECTIVE_RE.test(nextTrimmed)) ||
        matchListLine(next)
      ) {
        break;
      }
      paragraph.push(next);
      i += 1;
    }
    blocks.push({
      type: 'paragraph',
      children: inlineNodes(paragraph.join('\n'), options),
      sourceStart: start,
      sourceEnd: i,
    });
  }

  return blocks;
}

/**
 * 발표 모드용 슬라이드 분할.
 *
 * 코드펜스 바깥의 수평선(`---`/`***`/`___`) 라인을 슬라이드 경계로 사용한다.
 * 코드 블록 내부의 `---` 는 경계로 보지 않으며, 빈 슬라이드는 결과에서 제외한다.
 * 반환된 각 문자열은 그대로 parseMarkdown 으로 렌더할 수 있는 슬라이드 원문이다.
 */
export function splitSlides(source: string): string[] {
  const lines = source.split('\n');
  const slides: string[] = [];
  let current: string[] = [];
  let fence: string | null = null;

  for (const line of lines) {
    if (fence !== null) {
      current.push(line);
      if (line.trim().startsWith(fence)) {
        fence = null;
      }
      continue;
    }

    const fenceOpen = FENCE_RE.exec(line);
    if (fenceOpen) {
      fence = fenceOpen[1];
      current.push(line);
      continue;
    }

    if (HR_RE.test(line)) {
      slides.push(current.join('\n').trim());
      current = [];
      continue;
    }

    current.push(line);
  }
  slides.push(current.join('\n').trim());

  return slides.filter(slide => slide.length > 0);
}

/**
 * 런타임 프론트매터 검증용 값 목록.
 * `types/slides.ts` 의 `SlideLayout`/`SlideTransition` 유니온과 동기화된다
 * (`satisfies` 로 각 원소의 유효성을 컴파일 타임에 강제).
 */
const SLIDE_LAYOUTS = [
  'default',
  'cover',
  'section',
  'center',
  'two-cols',
  'image-right',
  'image-left',
  'quote',
  'end',
] as const satisfies readonly SlideLayout[];

const SLIDE_TRANSITIONS = [
  'slide-left',
  'slide-right',
  'slide-up',
  'slide-down',
  'fade',
  'zoom',
  'none',
] as const satisfies readonly SlideTransition[];

/** 슬라이드 프론트매터로 인식하려면 아래 키가 최소 1개 있어야 한다. */
const FRONTMATTER_KEYS = new Set([
  'layout',
  'transition',
  'background',
  'image',
  'class',
  'fit',
]);

const FRONT_LINE_RE = /^([A-Za-z_][A-Za-z0-9_-]*):\s*(.*)$/;

/** two-cols 레이아웃의 좌/우 칼럼 구분자 (Slidev 슬롯 문법). */
export const SLIDE_COLUMN_SEPARATOR = '::right::';

function stripQuotes(value: string): string {
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

/**
 * 텍스트가 슬라이드 프론트매터(플랫 `key: value` YAML 서브셋)인지 판별한다.
 *
 * 모든 비어있지 않은 줄이 `key: value` 형태이고 인식 키(FRONTMATTER_KEYS)를
 * 하나 이상 포함할 때만 파싱 결과를 돌려준다. 조건을 못 채우면 `null` 을 반환해
 * 일반 문단으로 취급되게 한다(문서 보기 오탐 방지).
 */
function parseFrontmatterLines(text: string): Record<string, string> | null {
  const map: Record<string, string> = {};
  let hasRecognized = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line === '') {
      continue;
    }
    const match = FRONT_LINE_RE.exec(line);
    if (!match) {
      return null;
    }
    const key = match[1];
    map[key] = stripQuotes(match[2].trim());
    if (FRONTMATTER_KEYS.has(key)) {
      hasRecognized = true;
    }
  }
  if (!hasRecognized || Object.keys(map).length === 0) {
    return null;
  }
  return map;
}

function normalizeLayout(value: string | undefined): SlideLayout | undefined {
  return value && (SLIDE_LAYOUTS as readonly string[]).includes(value)
    ? (value as SlideLayout)
    : undefined;
}

function normalizeTransition(value: string | undefined): SlideTransition | undefined {
  return value && (SLIDE_TRANSITIONS as readonly string[]).includes(value)
    ? (value as SlideTransition)
    : undefined;
}

function parseFitFlag(value: string | undefined): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }
  return !/^(false|no|off|0)$/i.test(value.trim());
}

function buildSlideConfig(map: Record<string, string>, isFirst: boolean): SlideConfig {
  return {
    layout: normalizeLayout(map.layout) ?? (isFirst ? 'cover' : 'default'),
    transition: normalizeTransition(map.transition),
    background: map.background || undefined,
    image: map.image || undefined,
    class: map.class || undefined,
    fit: parseFitFlag(map.fit),
    raw: map,
  };
}

/**
 * lines[i] 가 HTML 주석의 시작이면 주석이 끝난 다음 인덱스를, 아니면 null 을
 * 반환한다. 닫히지 않은 주석은 숨기지 않는다 — 문서 나머지가 통째로 사라진다.
 */
function matchCommentBlock(lines: string[], i: number): number | null {
  if (!lines[i].trim().startsWith('<!--')) {
    return null;
  }
  let j = i;
  while (j < lines.length) {
    if (lines[j].includes('-->')) {
      return j + 1;
    }
    j += 1;
  }
  return null;
}

/**
 * lines[i] 가 프론트매터 여는 HR 이면 닫는 HR 다음 인덱스를, 아니면 null 을 반환한다.
 * 문서 보기(parseMarkdown)에서 프론트매터 블록을 통째로 건너뛰는 데 쓴다.
 */
function matchFrontmatterBlock(lines: string[], i: number): number | null {
  if (!HR_RE.test(lines[i])) {
    return null;
  }
  let j = i + 1;
  const body: string[] = [];
  while (j < lines.length && !HR_RE.test(lines[j])) {
    body.push(lines[j]);
    j += 1;
  }
  if (j >= lines.length) {
    return null;
  }
  if (parseFrontmatterLines(body.join('\n')) === null) {
    return null;
  }
  return j + 1;
}

/**
 * 슬라이드 본문 끝의 HTML 주석을 발표자 노트로 떼어낸다 (Slidev 규약).
 *
 * 마지막 `<!--` 부터만 본다 — 본문 중간의 주석은 노트가 아니라 문서의 일부이고,
 * 여기서 걷어 가면 되살릴 방법이 없다.
 */
function extractSlideNotes(content: string): {content: string; notes?: string} {
  const trimmed = content.trimEnd();
  if (!trimmed.endsWith('-->')) {
    return {content};
  }
  const open = trimmed.lastIndexOf('<!--');
  if (open === -1) {
    return {content};
  }
  const notes = trimmed.slice(open + 4, trimmed.length - 3).trim();
  return {content: trimmed.slice(0, open).trimEnd(), notes: notes || undefined};
}

/**
 * 발표 모드용 슬라이드 덱 파싱 (Slidev 프론트매터 호환).
 *
 * `splitSlides` 로 얻은 각 청크가 프론트매터(플랫 YAML)이면 다음 콘텐츠 청크의
 * 설정으로 붙이고, 아니면 슬라이드 본문으로 취급한다. 레이아웃 기본값은 Slidev
 * 규칙을 따른다(첫 슬라이드 `cover`, 이후 `default`). 덱 전환 기본값은 첫 슬라이드
 * 프론트매터의 `transition` 에서 유래하며, 슬라이드별 `transition` 이 이를 덮는다.
 */
export function parseSlideDeck(source: string): ParsedSlideDeck {
  const chunks = splitSlides(source);
  const deck: DeckConfig = {transition: 'slide-left'};
  const slides: SlideSource[] = [];
  let pending: Record<string, string> | null = null;

  for (const chunk of chunks) {
    const frontmatter = parseFrontmatterLines(chunk);
    if (frontmatter) {
      pending = frontmatter;
      continue;
    }
    const map = pending ?? {};
    pending = null;
    const isFirst = slides.length === 0;
    if (isFirst) {
      const transition = normalizeTransition(map.transition);
      if (transition) {
        deck.transition = transition;
      }
    }
    const {content, notes} = extractSlideNotes(chunk);
    slides.push({config: buildSlideConfig(map, isFirst), content, notes});
  }

  return {config: deck, slides};
}

const AUTOLINK_RE = /^https?:\/\/[^\s<>")\]]+/;
const BADGE_RE = /^:badge\[([^\]|]*)\|([^\]|]*)(?:\|([^\]]*))?\]/;

function findDelimiter(text: string, from: number, delim: string): number {
  let index = from;
  while (index <= text.length - delim.length) {
    if (text[index] === '\\') {
      index += 2;
      continue;
    }
    if (text.startsWith(delim, index)) {
      return index;
    }
    index += 1;
  }
  return -1;
}

function pushText(nodes: InlineNode[], text: string) {
  if (text === '') {
    return;
  }
  const last = nodes[nodes.length - 1];
  if (last && last.type === 'text') {
    last.text += text;
  } else {
    nodes.push({type: 'text', text});
  }
}

function matchBracketSpan(
  text: string,
  from: number
): {inner: string; end: number} | null {
  // from 은 '[' 위치. 중첩 대괄호를 허용하며 닫는 ']' 를 찾는다.
  let depth = 0;
  for (let index = from; index < text.length; index += 1) {
    const ch = text[index];
    if (ch === '\\') {
      index += 1;
    } else if (ch === '[') {
      depth += 1;
    } else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        return {inner: text.slice(from + 1, index), end: index};
      }
    }
  }
  return null;
}

function matchParenSpan(
  text: string,
  from: number
): {inner: string; end: number} | null {
  // from 은 '(' 위치.
  let depth = 0;
  for (let index = from; index < text.length; index += 1) {
    const ch = text[index];
    if (ch === '\\') {
      index += 1;
    } else if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        return {inner: text.slice(from + 1, index), end: index};
      }
    }
  }
  return null;
}

/** 한 블록 안의 글을 인라인 노드로 읽는다. `options` 는 `parseMarkdown` 과 같다. */
export function parseInline(source: string, options?: MarkdownOptions): InlineNode[] {
  return inlineNodes(source, resolveOptions(options));
}

function inlineNodes(source: string, options: ResolvedOptions): InlineNode[] {
  const nodes: InlineNode[] = [];
  let i = 0;

  while (i < source.length) {
    const ch = source[i];

    // 이스케이프
    if (ch === '\\' && i + 1 < source.length) {
      pushText(nodes, source[i + 1]);
      i += 2;
      continue;
    }

    // 라인 끝 2칸 공백 → hard break
    if (ch === '\n') {
      const prev = nodes[nodes.length - 1];
      if (prev && prev.type === 'text' && /\s{2,}$/.test(prev.text)) {
        prev.text = prev.text.replace(/\s+$/, '');
        nodes.push({type: 'break'});
      } else {
        pushText(nodes, '\n');
      }
      i += 1;
      continue;
    }

    // 인라인 코드
    if (ch === '`') {
      let ticks = 1;
      while (source[i + ticks] === '`') {
        ticks += 1;
      }
      const marker = '`'.repeat(ticks);
      const close = source.indexOf(marker, i + ticks);
      if (close !== -1) {
        nodes.push({type: 'code', text: source.slice(i + ticks, close).trim()});
        i = close + ticks;
        continue;
      }
    }

    // 인라인 수식 $...$ ($$ 는 블록에서 처리되므로 단일 $ 만)
    if (options.math && ch === '$' && source[i + 1] !== '$') {
      const close = findDelimiter(source, i + 1, '$');
      if (close !== -1 && close > i + 1) {
        nodes.push({type: 'math', tex: source.slice(i + 1, close)});
        i = close + 1;
        continue;
      }
    }

    // 뱃지: :badge[label|message|color]
    if (options.badges && ch === ':' && source.startsWith(':badge[', i)) {
      const badge = BADGE_RE.exec(source.slice(i));
      if (badge) {
        nodes.push({
          type: 'badge',
          label: badge[1].trim(),
          message: badge[2].trim(),
          color: (badge[3] ?? '').trim() || 'blue',
        });
        i += badge[0].length;
        continue;
      }
    }

    // 위키링크: [[Target]] / [[Target|Label]]
    if (options.wikiLinks && ch === '[' && source[i + 1] === '[') {
      const close = source.indexOf(']]', i + 2);
      if (close !== -1) {
        const inner = source.slice(i + 2, close);
        const pipe = inner.indexOf('|');
        const target = (pipe === -1 ? inner : inner.slice(0, pipe)).trim();
        const label = (pipe === -1 ? inner : inner.slice(pipe + 1)).trim();
        if (target !== '') {
          nodes.push({type: 'wikilink', target, label: label || target});
          i = close + 2;
          continue;
        }
      }
    }

    // 이미지: ![alt](src)
    if (ch === '!' && source[i + 1] === '[') {
      const bracket = matchBracketSpan(source, i + 1);
      if (bracket && source[bracket.end + 1] === '(') {
        const paren = matchParenSpan(source, bracket.end + 1);
        if (paren) {
          if (options.images === 'alt') {
            // 바깥 주소를 불러오지 않도록 대체 글자만 남긴다.
            pushText(nodes, bracket.inner);
          } else {
            nodes.push({
              type: 'image',
              alt: bracket.inner,
              src: paren.inner.split(/\s+/)[0] ?? '',
            });
          }
          i = paren.end + 1;
          continue;
        }
      }
    }

    // 링크: [label](href)
    if (ch === '[') {
      const bracket = matchBracketSpan(source, i);
      if (bracket && source[bracket.end + 1] === '(') {
        const paren = matchParenSpan(source, bracket.end + 1);
        if (paren) {
          nodes.push({
            type: 'link',
            href: paren.inner.split(/\s+/)[0] ?? '',
            children: inlineNodes(bracket.inner, options),
          });
          i = paren.end + 1;
          continue;
        }
      }
    }

    // 강조 (strong/em) 와 취소선
    if (ch === '*' || ch === '_' || ch === '~') {
      const double = source.startsWith(ch + ch, i);
      if (ch === '~' && !double) {
        pushText(nodes, ch);
        i += 1;
        continue;
      }
      const marker = double ? ch + ch : ch;
      const close = findDelimiter(source, i + marker.length, marker);
      if (close !== -1 && close > i + marker.length) {
        const inner = inlineNodes(source.slice(i + marker.length, close), options);
        if (ch === '~') {
          nodes.push({type: 'del', children: inner});
        } else if (double) {
          nodes.push({type: 'strong', children: inner});
        } else {
          nodes.push({type: 'em', children: inner});
        }
        i = close + marker.length;
        continue;
      }
    }

    // 오토링크
    if (
      ch === 'h' &&
      (source.startsWith('http://', i) || source.startsWith('https://', i))
    ) {
      const link = AUTOLINK_RE.exec(source.slice(i));
      if (link) {
        nodes.push({
          type: 'link',
          href: link[0],
          children: [{type: 'text', text: link[0]}],
        });
        i += link[0].length;
        continue;
      }
    }

    pushText(nodes, ch);
    i += 1;
  }

  return nodes;
}

/**
 * 링크로 열어도 되는 주소인가. 문서 안 자리(`#…`) · `http:` · `https:` · `mailto:` 만 받는다(`javascript:` ·
 * `data:` 등은 렌더러가 링크 없는 글자로 그린다).
 */
export function isSafeHref(href: string): boolean {
  const value = href.trim();
  return value.startsWith('#') || /^(https?:|mailto:)/i.test(value);
}

/** AST 를 일반 텍스트로 평탄화한다 (검색·발췌용). */
export function inlineToPlainText(nodes: InlineNode[]): string {
  return nodes
    .map(node => {
      switch (node.type) {
        case 'text':
          return node.text;
        case 'code':
          return node.text;
        case 'math':
          return node.tex;
        case 'strong':
        case 'em':
        case 'del':
          return inlineToPlainText(node.children);
        case 'link':
          return inlineToPlainText(node.children);
        case 'image':
          return node.alt;
        case 'wikilink':
          return node.label;
        case 'badge':
          return `${node.label}: ${node.message}`;
        case 'break':
          return '\n';
        default:
          return '';
      }
    })
    .join('');
}

/** 문서에 등장하는 모든 위키링크 대상 제목을 수집한다. */
export function collectWikiLinkTargets(blocks: MarkdownBlock[]): string[] {
  const targets = new Set<string>();

  const visitInline = (nodes: InlineNode[]) => {
    for (const node of nodes) {
      if (node.type === 'wikilink') {
        targets.add(node.target);
      } else if (
        node.type === 'strong' ||
        node.type === 'em' ||
        node.type === 'del' ||
        node.type === 'link'
      ) {
        visitInline(node.children);
      }
    }
  };

  const visitList = (list: ListBlock) => {
    for (const item of list.items) {
      visitInline(item.children);
      if (item.subList) {
        visitList(item.subList);
      }
    }
  };

  const visitBlocks = (items: MarkdownBlock[]) => {
    for (const block of items) {
      switch (block.type) {
        case 'heading':
        case 'paragraph':
          visitInline(block.children);
          break;
        case 'quote':
          visitBlocks(block.blocks);
          break;
        case 'list':
          visitList(block);
          break;
        case 'table':
          block.header.forEach(visitInline);
          block.rows.forEach(row => row.forEach(visitInline));
          break;
        default:
          break;
      }
    }
  };

  visitBlocks(blocks);
  return [...targets];
}

/** 목차 한 줄. `blockIndex` 는 `parseMarkdown` 결과에서 그 제목 블록의 자리다. */
export interface MarkdownHeading {
  id: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  blockIndex: number;
}

/**
 * 제목 글자를 주소의 `#id` 로 바꾼다. 소문자로 바꾸고 글자 · 숫자 · 공백 · `-` 만 남긴 뒤
 * 공백 묶음을 `-` 하나로 바꾼다. 한글은 그대로 남는다. 남는 것이 없으면 빈 문자열이다.
 */
export function headingSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

/**
 * 맨 위 단계의 제목 블록을 목차로 모은다(인용 안의 제목은 넣지 않는다). id 는 `headingSlug` 이고,
 * 비면 `section-<n>`(제목 순서, 1부터), 앞에서 이미 쓴 id 면 `-2` · `-3` … 을 붙인다.
 * `MarkdownView` 의 `headingAnchors` 가 같은 id 를 제목 태그에 단다.
 */
export function collectHeadings(blocks: MarkdownBlock[]): MarkdownHeading[] {
  const used = new Set<string>();
  const headings: MarkdownHeading[] = [];
  blocks.forEach((block, blockIndex) => {
    if (block.type !== 'heading') {
      return;
    }
    const text = inlineToPlainText(block.children).trim();
    const base = headingSlug(text) || `section-${headings.length + 1}`;
    let id = base;
    for (let n = 2; used.has(id); n++) {
      id = `${base}-${n}`;
    }
    used.add(id);
    headings.push({id, level: block.level, text, blockIndex});
  });
  return headings;
}

/**
 * 본문의 첫 블록이 문서 제목과 같은 글의 1단계 제목인가(앞뒤 공백 · 대소문자는 따지지 않는다).
 * 읽기 화면은 제목 머리를 따로 그리므로 이 블록을 건너뛴다.
 */
export function isLeadingTitle(blocks: MarkdownBlock[], title: string): boolean {
  const first = blocks[0];
  return (
    first?.type === 'heading' &&
    first.level === 1 &&
    inlineToPlainText(first.children).trim().toLowerCase() ===
      title.trim().toLowerCase()
  );
}
