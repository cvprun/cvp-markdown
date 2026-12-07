import {useCallback, useMemo, useReducer} from 'react';

import {INK_UNDO_LIMIT} from '@/constants/slideshow';
import type {DeckInk, InkStroke} from '@/types/slides';

// ---------------------------------------------------------------------------
// 발표 세션의 잉크 상태. 슬라이드별 획 목록과 슬라이드별 실행 취소 스택을 함께
// 들고 있다 — PowerPoint 처럼 실행 취소는 "지금 보고 있는 슬라이드" 에만 미친다
// (다른 슬라이드로 넘어갔다 돌아와도 그 슬라이드의 스택은 그대로 남는다).
//
// 배경: docs/plans/wiki-slideshow-tools-roadmap.md
// ---------------------------------------------------------------------------

type SlideStrokes = Record<number, InkStroke[]>;

interface InkState {
  strokes: SlideStrokes;
  /** 슬라이드별 실행 취소 스택 (가장 최근이 뒤). */
  past: Record<number, InkStroke[][]>;
  /** 슬라이드별 다시 실행 스택. 새로 편집하면 비워진다. */
  future: Record<number, InkStroke[][]>;
  /** 로드/초기화 이후 무엇이든 바뀌었는가. 종료 시 "유지?" 를 물을지 정한다. */
  dirty: boolean;
}

type InkAction =
  | {type: 'add'; index: number; stroke: InkStroke}
  | {type: 'erase'; index: number; ids: readonly string[]}
  | {type: 'clear'; index: number}
  | {type: 'undo'; index: number}
  | {type: 'redo'; index: number}
  | {type: 'reset'; deck: DeckInk};

function strokesAt(state: InkState, index: number): InkStroke[] {
  return state.strokes[index] ?? [];
}

/** 편집 하나를 적용한다 — 이전 상태를 실행 취소 스택에 밀고 다시 실행을 버린다. */
function commit(state: InkState, index: number, next: InkStroke[]): InkState {
  const past = [...(state.past[index] ?? []), strokesAt(state, index)];
  return {
    strokes: {...state.strokes, [index]: next},
    // 스택이 무한히 자라면 긴 발표의 메모리가 획 수만큼 늘어난다.
    past: {...state.past, [index]: past.slice(-INK_UNDO_LIMIT)},
    future: {...state.future, [index]: []},
    dirty: true,
  };
}

function reducer(state: InkState, action: InkAction): InkState {
  switch (action.type) {
    case 'add':
      return commit(state, action.index, [
        ...strokesAt(state, action.index),
        action.stroke,
      ]);

    case 'erase': {
      const ids = new Set(action.ids);
      const current = strokesAt(state, action.index);
      const next = current.filter(stroke => !ids.has(stroke.id));
      // 지운 것이 없으면 실행 취소 스택에 빈 단계를 쌓지 않는다.
      return next.length === current.length ? state : commit(state, action.index, next);
    }

    case 'clear':
      return strokesAt(state, action.index).length === 0
        ? state
        : commit(state, action.index, []);

    case 'undo': {
      const past = state.past[action.index] ?? [];
      if (past.length === 0) {
        return state;
      }
      return {
        strokes: {...state.strokes, [action.index]: past[past.length - 1]},
        past: {...state.past, [action.index]: past.slice(0, -1)},
        future: {
          ...state.future,
          [action.index]: [
            ...(state.future[action.index] ?? []),
            strokesAt(state, action.index),
          ],
        },
        dirty: true,
      };
    }

    case 'redo': {
      const future = state.future[action.index] ?? [];
      if (future.length === 0) {
        return state;
      }
      return {
        strokes: {...state.strokes, [action.index]: future[future.length - 1]},
        past: {
          ...state.past,
          [action.index]: [
            ...(state.past[action.index] ?? []),
            strokesAt(state, action.index),
          ],
        },
        future: {...state.future, [action.index]: future.slice(0, -1)},
        dirty: true,
      };
    }

    case 'reset':
      return initial(action.deck);

    default:
      return state;
  }
}

function initial(deck: DeckInk): InkState {
  const strokes: SlideStrokes = {};
  for (const [index, slide] of Object.entries(deck)) {
    strokes[Number(index)] = slide.strokes;
  }
  // 로드 직후는 깨끗한 상태다 — 아무것도 그리지 않고 나가면 묻지 않는다.
  return {strokes, past: {}, future: {}, dirty: false};
}

export interface SlideInkController {
  /** 저장 형식으로 바로 넘길 수 있는 덱 전체 잉크. */
  deck: DeckInk;
  /** 로드 이후 편집이 있었는가. */
  dirty: boolean;
  strokesOf: (index: number) => InkStroke[];
  hasInk: (index: number) => boolean;
  canUndo: (index: number) => boolean;
  canRedo: (index: number) => boolean;
  addStroke: (index: number, stroke: InkStroke) => void;
  eraseStrokes: (index: number, ids: readonly string[]) => void;
  clearSlide: (index: number) => void;
  undo: (index: number) => void;
  redo: (index: number) => void;
  reset: (deck: DeckInk) => void;
}

/**
 * 발표 잉크 상태를 관리한다.
 *
 * `hashes` 는 슬라이드 본문 해시 목록(`hashSlide`)이다 — 저장할 때 어느
 * 슬라이드의 잉크였는지를 함께 실어야 나중에 재배열된 덱 위로 되돌릴 수 있다.
 */
export function useSlideInk(
  hashes: readonly string[],
  initialDeck: DeckInk = {}
): SlideInkController {
  const [state, dispatch] = useReducer(reducer, initialDeck, initial);

  const deck = useMemo(() => {
    const result: DeckInk = {};
    for (const [key, strokes] of Object.entries(state.strokes)) {
      const index = Number(key);
      result[index] = {hash: hashes[index] ?? '', strokes};
    }
    return result;
  }, [state.strokes, hashes]);

  const strokesOf = useCallback(
    (index: number) => state.strokes[index] ?? [],
    [state.strokes]
  );

  return {
    deck,
    dirty: state.dirty,
    strokesOf,
    hasInk: useCallback(
      (index: number) => (state.strokes[index] ?? []).length > 0,
      [state.strokes]
    ),
    canUndo: useCallback(
      (index: number) => (state.past[index] ?? []).length > 0,
      [state.past]
    ),
    canRedo: useCallback(
      (index: number) => (state.future[index] ?? []).length > 0,
      [state.future]
    ),
    addStroke: useCallback(
      (index: number, stroke: InkStroke) => dispatch({type: 'add', index, stroke}),
      []
    ),
    eraseStrokes: useCallback(
      (index: number, ids: readonly string[]) => dispatch({type: 'erase', index, ids}),
      []
    ),
    clearSlide: useCallback((index: number) => dispatch({type: 'clear', index}), []),
    undo: useCallback((index: number) => dispatch({type: 'undo', index}), []),
    redo: useCallback((index: number) => dispatch({type: 'redo', index}), []),
    reset: useCallback((next: DeckInk) => dispatch({type: 'reset', deck: next}), []),
  };
}
