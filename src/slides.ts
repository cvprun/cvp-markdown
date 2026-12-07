/**
 * `@cvprun/markdown/slides`: 슬라이드 발표 화면. 문구 묶음(`markdownI18n`)은 `@cvprun/markdown/react` 에서
 * 가져와 등록한다(docs/guides/api.md).
 */
export {default as SlideDeck} from '@/components/slides/SlideDeck';
export type {SlideDeckProps} from '@/components/slides/SlideDeck';
export {default as SlidesSyntaxHelp} from '@/components/slides/SlidesSyntaxHelp';
export {defaultFormatClock} from '@/lib/clock';
export {inkByteSize, isInkEmpty} from '@/lib/slide-ink';
export {MAX_INK_BYTES, SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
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
