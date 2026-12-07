import {
  Crosshair,
  Eraser,
  Highlighter,
  MousePointer2,
  PenLine,
  type LucideIcon,
} from 'lucide-react';

import type {SlideshowTool} from '@/types/slides';

// ---------------------------------------------------------------------------
// 발표 모드(SlideDeck)의 단일 소스: 어떤 포인터 도구가 있는지, 각 도구와 화면
// 조작의 단축키가 무엇인지, 잉크 팔레트·굵기·판정 반경이 얼마인지. 컨트롤
// 스트립·컨텍스트 메뉴·단축키 도움말·keydown 디스패처가 전부 아래 표에서
// 파생된다 — 도구 이름이나 단축키 글자를 다른 곳에 하드코딩하지 않는다.
// (라벨링 에디터의 constants/annotationTools.ts 와 같은 역할)
// ---------------------------------------------------------------------------

/** 슬라이드 캔버스의 논리 크기 (16:9). 렌더·잉크 좌표·인쇄가 공유하는 기준. */
export const SLIDE_WIDTH = 960;
export const SLIDE_HEIGHT = 540;

/**
 * 동적 로케일 키를 `t()` 에 넘길 때 쓰는 대표 리터럴 타입.
 *
 * 로케일 키 union 은 6000개가 넘어 `string` 을 그대로 넘기면 오버로드가 풀리지
 * 않는다. 표에서 꺼낸 키는 이 타입으로
 * 캐스팅해 넘긴다 — 값 자체는 여전히 문자열이고 검증은 테스트가 한다.
 */
export type SlideshowLabelKey = 'wikiSlides.tools.pen';

export interface SlideshowToolDef {
  tool: SlideshowTool;
  icon: LucideIcon;
  /** i18n key under `wikiSlides.tools.*`. */
  labelKey: string;
  /** 정식 단축키 — 수식키 없는 한 글자(비교는 소문자). */
  key: string;
  /**
   * PowerPoint 와 같은 Ctrl 조합 별칭. 브라우저가 선점한 조합(Ctrl+L 주소창 등)은
   * 가로채지 못할 수 있어 **정식은 언제나 단일 키** 이고 이쪽은 덤이다.
   */
  ctrlAlias?: string;
}

/**
 * 포인터 도구 5종. PowerPoint 슬라이드 쇼의 "포인터 옵션" 과 같은 구성이다.
 *
 * `arrow` 가 목록 맨 앞인 이유: 도구를 끄는 것도 하나의 선택이고, 컨트롤
 * 스트립·컨텍스트 메뉴가 이 순서를 그대로 쓴다.
 */
export const SLIDESHOW_TOOLS: readonly SlideshowToolDef[] = [
  {
    tool: 'arrow',
    icon: MousePointer2,
    labelKey: 'wikiSlides.tools.arrow',
    key: 'a',
    ctrlAlias: 'a',
  },
  {
    tool: 'pen',
    icon: PenLine,
    labelKey: 'wikiSlides.tools.pen',
    key: 'p',
    ctrlAlias: 'p',
  },
  {
    tool: 'highlighter',
    icon: Highlighter,
    labelKey: 'wikiSlides.tools.highlighter',
    key: 'h',
    ctrlAlias: 'i',
  },
  {
    tool: 'eraser',
    icon: Eraser,
    labelKey: 'wikiSlides.tools.eraser',
    key: 'e',
    ctrlAlias: 'e',
  },
  {
    tool: 'laser',
    icon: Crosshair,
    labelKey: 'wikiSlides.tools.laser',
    key: 'l',
    ctrlAlias: 'l',
  },
];

export const SLIDESHOW_TOOL_MAP: Record<SlideshowTool, SlideshowToolDef> =
  Object.fromEntries(SLIDESHOW_TOOLS.map(def => [def.tool, def])) as Record<
    SlideshowTool,
    SlideshowToolDef
  >;

/** 잉크를 남기는 도구인가 (펜·형광펜). 지우개·레이저·화살표는 아니다. */
export function isInkTool(tool: SlideshowTool): tool is 'pen' | 'highlighter' {
  return tool === 'pen' || tool === 'highlighter';
}

/** 포인터를 잡아야 하는 도구인가 — 이때 스테이지 클릭은 슬라이드를 넘기지 않는다. */
export function isDrawingTool(tool: SlideshowTool): boolean {
  return isInkTool(tool) || tool === 'eraser';
}

/** 수식키 없는 한 글자가 고르는 도구. 없으면 undefined. */
export function toolForKey(key: string): SlideshowTool | undefined {
  const lower = key.toLowerCase();
  return SLIDESHOW_TOOLS.find(def => def.key === lower)?.tool;
}

/** Ctrl 조합 별칭이 고르는 도구 (PowerPoint 호환, best-effort). */
export function toolForCtrlKey(key: string): SlideshowTool | undefined {
  const lower = key.toLowerCase();
  return SLIDESHOW_TOOLS.find(def => def.ctrlAlias === lower)?.tool;
}

/**
 * 도구 선택 외의 단축키. 값은 전부 소문자 비교 기준이며 `+` 는 `=` 자판도
 * 함께 받는다(디스패처가 처리).
 *
 * `zoomReset` 의 `0` 은 숫자 이동 버퍼와 자판을 공유한다 — 버퍼가 비어 있을
 * 때만 배율을 되돌리고, 버퍼가 차 있으면 `10` 처럼 자릿수로 들어간다.
 */
export const SLIDESHOW_KEYS = {
  /** 현재 슬라이드의 잉크 모두 지우기. PowerPoint 의 `E` 는 지우개에 양보했다. */
  clearSlideInk: 'shift+e',
  toggleInk: 'ctrl+m',
  undo: 'ctrl+z',
  redo: 'ctrl+shift+z',
  redoAlias: 'ctrl+y',
  blankBlack: 'b',
  blankWhite: 'w',
  magnifier: 'z',
  zoomIn: '+',
  zoomOut: '-',
  zoomReset: '0',
  presenter: 'n',
  fullscreen: 'f',
  overview: 'o',
  overviewAlias: 'g',
  help: '?',
  helpAlias: 'f1',
} as const;

/** 단축키 도움말·컨텍스트 메뉴가 읽는 섹션. */
export type ShortcutSection = 'navigation' | 'tools' | 'ink' | 'screen' | 'presenter';

export interface ShortcutRow {
  /** i18n key. */
  labelKey: string;
  /** 표기할 키들 — 여러 개면 "또는" 이다. */
  keys: readonly string[];
}

export interface ShortcutGroup {
  section: ShortcutSection;
  /** i18n key under `wikiSlides.shortcuts.*`. */
  titleKey: string;
  rows: readonly ShortcutRow[];
}

/**
 * 단축키 전체 표. 기존 탐색 키(→ ← Space PageUp/Down Home End O Esc)도 여기에
 * 적어 두어, 화면에 보이는 도움말과 실제 디스패처가 한 곳에서 갈린다.
 */
export const SLIDESHOW_SHORTCUTS: readonly ShortcutGroup[] = [
  {
    section: 'navigation',
    titleKey: 'wikiSlides.shortcuts.sectionNavigation',
    rows: [
      {labelKey: 'wikiSlides.next', keys: ['→', 'Space', 'PageDown']},
      {labelKey: 'wikiSlides.prev', keys: ['←', 'PageUp']},
      {labelKey: 'wikiSlides.shortcuts.first', keys: ['Home']},
      {labelKey: 'wikiSlides.shortcuts.last', keys: ['End']},
      {labelKey: 'wikiSlides.overview', keys: ['O', 'G']},
      {labelKey: 'wikiSlides.shortcuts.goto', keys: ['1..9', 'Enter']},
      {labelKey: 'wikiSlides.menu.lastViewed', keys: ['Backspace']},
      {labelKey: 'wikiSlides.exit', keys: ['Esc']},
    ],
  },
  {
    section: 'tools',
    titleKey: 'wikiSlides.shortcuts.sectionTools',
    rows: [
      {labelKey: 'wikiSlides.tools.arrow', keys: ['A', 'Ctrl+A']},
      {labelKey: 'wikiSlides.tools.pen', keys: ['P', 'Ctrl+P']},
      {labelKey: 'wikiSlides.tools.highlighter', keys: ['H', 'Ctrl+I']},
      {labelKey: 'wikiSlides.tools.eraser', keys: ['E', 'Ctrl+E']},
      {labelKey: 'wikiSlides.tools.laser', keys: ['L', 'Ctrl+L']},
    ],
  },
  {
    section: 'ink',
    titleKey: 'wikiSlides.shortcuts.sectionInk',
    rows: [
      {labelKey: 'wikiSlides.ink.undo', keys: ['Ctrl+Z']},
      {labelKey: 'wikiSlides.ink.redo', keys: ['Ctrl+Shift+Z', 'Ctrl+Y']},
      {labelKey: 'wikiSlides.ink.clearSlide', keys: ['Shift+E']},
      {labelKey: 'wikiSlides.ink.toggle', keys: ['Ctrl+M']},
    ],
  },
  {
    section: 'screen',
    titleKey: 'wikiSlides.shortcuts.sectionScreen',
    rows: [
      {labelKey: 'wikiSlides.screen.black', keys: ['B']},
      {labelKey: 'wikiSlides.screen.white', keys: ['W']},
      {labelKey: 'wikiSlides.screen.magnifier', keys: ['Z']},
      {labelKey: 'wikiSlides.screen.zoomIn', keys: ['+']},
      {labelKey: 'wikiSlides.screen.zoomOut', keys: ['-']},
      {labelKey: 'wikiSlides.screen.zoomReset', keys: ['0']},
    ],
  },
  {
    section: 'presenter',
    titleKey: 'wikiSlides.shortcuts.sectionPresenter',
    rows: [
      {labelKey: 'wikiSlides.presenter.open', keys: ['N']},
      {labelKey: 'wikiSlides.shortcuts.help', keys: ['?', 'F1']},
      {labelKey: 'wikiSlides.fullscreen', keys: ['F']},
    ],
  },
];

/**
 * 메뉴·도움말에 곁들이는 단축키 표기. 한 글자는 대문자로, 조합은 각 조각을
 * 대문자로 시작해 이어 붙인다 (`shift+e` → `Shift+E`).
 */
export function keyLabel(key: string): string {
  return key
    .split('+')
    .map(part =>
      part.length === 1
        ? part.toUpperCase()
        : `${part[0].toUpperCase()}${part.slice(1)}`
    )
    .join('+');
}

export interface InkColorDef {
  /** 팔레트 안에서의 식별자 (i18n 키의 꼬리이기도 하다). */
  name: string;
  /** `#rrggbb`. */
  value: string;
  /** i18n key under `wikiSlides.ink.colors.*`. */
  labelKey: string;
}

/**
 * 잉크 색 10종. 어두운 슬라이드와 밝은 슬라이드 모두에서 보이도록 검정과
 * 흰색을 함께 둔다 — 배경은 프론트매터가 정하므로 한쪽만으로는 모자란다.
 */
export const INK_PALETTE: readonly InkColorDef[] = [
  {name: 'red', value: '#ef4444', labelKey: 'wikiSlides.ink.colors.red'},
  {name: 'orange', value: '#f97316', labelKey: 'wikiSlides.ink.colors.orange'},
  {name: 'yellow', value: '#eab308', labelKey: 'wikiSlides.ink.colors.yellow'},
  {name: 'green', value: '#22c55e', labelKey: 'wikiSlides.ink.colors.green'},
  {name: 'teal', value: '#14b8a6', labelKey: 'wikiSlides.ink.colors.teal'},
  {name: 'blue', value: '#3b82f6', labelKey: 'wikiSlides.ink.colors.blue'},
  {name: 'purple', value: '#a855f7', labelKey: 'wikiSlides.ink.colors.purple'},
  {name: 'pink', value: '#ec4899', labelKey: 'wikiSlides.ink.colors.pink'},
  {name: 'black', value: '#000000', labelKey: 'wikiSlides.ink.colors.black'},
  {name: 'white', value: '#ffffff', labelKey: 'wikiSlides.ink.colors.white'},
];

/** 도구별 기본 색 — PowerPoint 기본값(펜 빨강, 형광펜 노랑)을 따른다. */
export const DEFAULT_INK_COLOR: Record<'pen' | 'highlighter', string> = {
  pen: '#ef4444',
  highlighter: '#eab308',
};

/** 도구별 굵기 3단 (논리 px). 형광펜은 펜보다 훨씬 두껍다. */
export const INK_WIDTHS: Record<'pen' | 'highlighter', readonly number[]> = {
  pen: [2, 4, 8],
  highlighter: [12, 20, 32],
};

export const DEFAULT_INK_WIDTH: Record<'pen' | 'highlighter', number> = {
  pen: 4,
  highlighter: 20,
};

/**
 * 형광펜 불투명도. 획 하나를 path 하나로 그리므로 자기 자신과 겹쳐도 더
 * 진해지지 않는다 (stroke-opacity 는 획 전체에 한 번 적용된다).
 */
export const HIGHLIGHTER_OPACITY = 0.4;

/** 지우개 판정 반경(논리 px). 획 굵기의 절반이 여기에 더해진다. */
export const ERASER_RADIUS = 12;

/** 레이저 점 반지름(논리 px). */
export const LASER_RADIUS = 8;

/** `+`/`-` 가 오가는 배율 단계. 첫 값 1 은 "확대 없음"이다. */
export const ZOOM_STEPS: readonly number[] = [1, 1.5, 2, 3, 4];

/** 돋보기로 영역을 고르면 적용되는 배율 (PowerPoint 와 같은 2배). */
export const MAGNIFIER_ZOOM = 2;

/** 숫자 이동 버퍼가 살아 있는 시간(ms). 지나면 처음부터 다시 입력한다. */
export const GOTO_BUFFER_MS = 1500;

/** 슬라이드별 실행 취소 스택의 최대 깊이. */
export const INK_UNDO_LIMIT = 50;

/**
 * 저장 가능한 잉크 문서의 최대 바이트. `wiki_page_inks.ink` 의 CHECK 와 같은
 * 값이라, 클라이언트가 먼저 재서 초과하면 DB 를 왕복하지 않는다.
 */
export const MAX_INK_BYTES = 1048576;
