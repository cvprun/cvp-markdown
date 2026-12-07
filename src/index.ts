/**
 * `@cvprun/markdown`: 파서 · 순수 모듈 진입점. React · DOM 없이 실행된다(Worker · 서버에서도 쓴다).
 * 렌더러는 `@cvprun/markdown/react`, 발표 화면은 `/slides`, 편집기는 `/editor` 에 있다(docs/guides/api.md).
 */
export {
  collectHeadings,
  collectWikiLinkTargets,
  headingSlug,
  inlineToPlainText,
  isLeadingTitle,
  isSafeHref,
  MARKDOWN_PRESETS,
  parseInline,
  parseMarkdown,
  parseSlideDeck,
  SLIDE_COLUMN_SEPARATOR,
  splitSlides,
} from '@/lib/markdown';
export type {
  InlineNode,
  ListBlock,
  ListItem,
  MarkdownBlock,
  MarkdownHeading,
  MarkdownOptions,
  TableAlign,
} from '@/lib/markdown';
export {
  extractWikiLinkKeys,
  WIKI_LINK_KEY_MAX,
  WIKI_LINKS_PER_PAGE_MAX,
  wikiTitleKey,
} from '@/lib/links';

// 코드 강조 · 다이어그램 · 수식의 순수 해석기
export {
  resolveLanguage,
  tokenizeCode,
  tokenizeMarkdownLine,
} from '@/lib/markdown-highlight';
export type {
  HighlightToken,
  MarkdownLineKind,
  MarkdownLineToken,
  TokenKind,
} from '@/lib/markdown-highlight';
export {DIAGRAM_TEMPLATES, parseDiagram} from '@/lib/mermaid-lite';
export type {
  DiagramModel,
  DiagramParseError,
  FlowchartModel,
  FlowEdge,
  FlowNode,
  FlowNodeShape,
  SequenceMessage,
  SequenceModel,
  SequenceParticipant,
} from '@/lib/mermaid-lite';
export {LATEX_PALETTE, parseLatex} from '@/lib/latex';
export type {LatexNode} from '@/lib/latex';

// 덱 · 슬라이드 · 잉크 타입
export type {
  DeckConfig,
  DeckInk,
  InkPoint,
  InkStroke,
  ParsedSlideDeck,
  SlideConfig,
  SlideCursorMode,
  SlideInk,
  SlideLayout,
  SlideshowTool,
  SlideSource,
  SlideTransition,
  WikiPageInkDocument,
} from '@/types/slides';
