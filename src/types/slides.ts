/**
 * 슬라이드 덱 · 발표 잉크의 타입. office.cvp.run 의 `shared/types/wiki.ts` 에서 덱 · 슬라이드 · 잉크 타입만
 * 옮겼다(위키 페이지 · 검토 · 공유 타입은 옮기지 않았다, docs/guides/origin.md).
 */

/**
 * 발표 모드 슬라이드 레이아웃 (Slidev 호환).
 *
 * `default` 외의 레이아웃은 `components/slides` 의 SlideView 가
 * 각기 다른 구도로 렌더한다. 런타임 검증 배열은 `lib/markdown.ts`.
 */
export type SlideLayout =
  | 'default'
  | 'cover'
  | 'section'
  | 'center'
  | 'two-cols'
  | 'image-right'
  | 'image-left'
  | 'quote'
  | 'end';

/** 슬라이드 전환 애니메이션 (Slidev 호환). */
export type SlideTransition =
  'slide-left' | 'slide-right' | 'slide-up' | 'slide-down' | 'fade' | 'zoom' | 'none';

/** 개별 슬라이드의 프론트매터 설정. */
export interface SlideConfig {
  layout: SlideLayout;
  /** 슬라이드별 전환. 미지정 시 덱 기본값(`DeckConfig.transition`)을 따른다. */
  transition?: SlideTransition;
  /** 배경 — 색상/그라디언트/이미지 URL. */
  background?: string;
  /** `image-right`/`image-left` 레이아웃용 이미지 경로. */
  image?: string;
  /** 슬라이드 루트에 추가할 클래스. */
  class?: string;
  /**
   * 콘텐츠가 캔버스를 넘칠 때 자동 축소(auto-fit) 여부.
   * 미지정(undefined)은 활성으로 간주하며, `fit: false` 로만 해제한다.
   */
  fit?: boolean;
  /** 파싱된 원본 프론트매터 키-값 전체 (Slidev 호환 키 보존용). */
  raw: Record<string, string>;
}

/** 발표 덱 전체 기본값 — 문서 최상단(첫 슬라이드) 프론트매터에서 유래. */
export interface DeckConfig {
  transition: SlideTransition;
}

/** 파싱된 개별 슬라이드 — 프론트매터를 제거한 본문 + 설정. */
export interface SlideSource {
  config: SlideConfig;
  /** 프론트매터와 발표자 노트를 제거한 슬라이드 본문 Markdown. */
  content: string;
  /**
   * 슬라이드 끝 HTML 주석(`<!-- ... -->`)에서 떼어낸 발표자 노트 (Slidev 규약).
   * 발표자 보기에만 나타나고 슬라이드 본문에는 렌더되지 않는다.
   */
  notes?: string;
}

/** `parseSlideDeck` 결과 — 덱 기본값 + 슬라이드 목록. */
export interface ParsedSlideDeck {
  config: DeckConfig;
  slides: SlideSource[];
}

// ---------------------------------------------------------------------------
// 발표 모드 보조 도구 (펜·형광펜·레이저·잉크 보존)
// ---------------------------------------------------------------------------

/**
 * 발표 화면의 포인터 도구.
 *
 * `arrow` 는 "도구 없음"이다 — 이때만 스테이지 클릭이 다음 슬라이드로 넘어가고,
 * 잉크 레이어는 포인터를 통과시킨다.
 */
export type SlideshowTool = 'arrow' | 'pen' | 'highlighter' | 'eraser' | 'laser';

/**
 * 발표 중 마우스 커서를 어떻게 다룰지 (PowerPoint 의 "화살표 옵션").
 * `auto` 는 멈춰 있으면 숨기고 움직이면 다시 보이는 기존 동작이다.
 */
export type SlideCursorMode = 'auto' | 'visible' | 'hidden';

/**
 * 잉크 한 점. 좌표는 항상 960×540 논리 캔버스 기준이라 창 크기·전체화면·확대·
 * 인쇄가 달라져도 같은 자리를 가리킨다.
 */
export interface InkPoint {
  x: number;
  y: number;
  /** 필압(0..1). 스타일러스가 알려줄 때만 실린다 — 현재 굵기에는 쓰지 않는다. */
  p?: number;
}

/** 한 번의 pointerdown→pointerup 이 남긴 획. */
export interface InkStroke {
  id: string;
  tool: 'pen' | 'highlighter';
  /** 팔레트의 `#rrggbb`. 형광펜 불투명도는 렌더러 상수라 저장하지 않는다. */
  color: string;
  /** 논리 px 굵기. */
  width: number;
  points: InkPoint[];
}

/**
 * 한 슬라이드의 잉크. `hash` 는 저장 당시 슬라이드 본문의 해시로, 본문이
 * 재배열된 뒤에도 잉크를 제자리에 되돌리는 데 쓴다.
 */
export interface SlideInk {
  hash: string;
  strokes: InkStroke[];
}

/** 덱 전체의 잉크 — 키는 슬라이드 index. 발표 세션의 상태이자 복원 결과다. */
export type DeckInk = Record<number, SlideInk>;

/**
 * 덱 잉크의 저장 형식(`serializeDeckInk` · `restoreDeckInk`). 이름은 office.cvp.run 의 저장 칸
 * (`wiki_page_inks.ink`)에서 왔다.
 */
export interface WikiPageInkDocument {
  version: 1;
  slides: Array<{index: number; hash: string; strokes: InkStroke[]}>;
}
