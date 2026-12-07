import {act, renderHook} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {INK_UNDO_LIMIT} from '@/constants/slideshow';
import {useSlideInk} from '@/hooks/useSlideInk';
import type {InkStroke} from '@/types/slides';

const HASHES = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc'];

function stroke(id: string): InkStroke {
  return {id, tool: 'pen', color: '#ef4444', width: 4, points: [{x: 1, y: 1}]};
}

describe('useSlideInk', () => {
  it('starts empty and clean', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    expect(result.current.deck).toEqual({});
    expect(result.current.dirty).toBe(false);
    expect(result.current.strokesOf(0)).toEqual([]);
    expect(result.current.hasInk(0)).toBe(false);
  });

  // 로드한 잉크만으로는 dirty 가 아니다 — 아무것도 하지 않고 나가면 묻지 않는다.
  it('loads saved ink without marking the deck dirty', () => {
    const {result} = renderHook(() =>
      useSlideInk(HASHES, {1: {hash: 'bbbbbbbb', strokes: [stroke('a')]}})
    );
    expect(result.current.strokesOf(1)).toHaveLength(1);
    expect(result.current.dirty).toBe(false);
  });

  it('adds strokes to the slide that was drawn on', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => result.current.addStroke(1, stroke('a')));
    expect(result.current.strokesOf(1)).toEqual([stroke('a')]);
    expect(result.current.strokesOf(0)).toEqual([]);
    expect(result.current.dirty).toBe(true);
  });

  // 저장은 index 뿐 아니라 본문 해시를 함께 실어야 복원이 재배열에 견딘다.
  it('stamps each slide with its content hash', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => result.current.addStroke(2, stroke('a')));
    expect(result.current.deck[2]).toEqual({
      hash: 'cccccccc',
      strokes: [stroke('a')],
    });
  });

  it('erases only the strokes it was given', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => {
      result.current.addStroke(0, stroke('a'));
      result.current.addStroke(0, stroke('b'));
    });
    act(() => result.current.eraseStrokes(0, ['a']));
    expect(result.current.strokesOf(0).map(s => s.id)).toEqual(['b']);
  });

  // 지운 것이 없는데 스택을 쌓으면 Ctrl+Z 가 아무 일도 하지 않는 단계를 만든다.
  it('ignores an erase that matches nothing', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => result.current.addStroke(0, stroke('a')));
    act(() => result.current.eraseStrokes(0, ['zzz']));
    expect(result.current.canUndo(0)).toBe(true);
    act(() => result.current.undo(0));
    expect(result.current.strokesOf(0)).toEqual([]);
  });

  it('clears one slide and leaves the others alone', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => {
      result.current.addStroke(0, stroke('a'));
      result.current.addStroke(1, stroke('b'));
    });
    act(() => result.current.clearSlide(0));
    expect(result.current.strokesOf(0)).toEqual([]);
    expect(result.current.strokesOf(1)).toHaveLength(1);
  });

  it('ignores clearing a slide that has no ink', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => result.current.clearSlide(0));
    expect(result.current.canUndo(0)).toBe(false);
    expect(result.current.dirty).toBe(false);
  });

  it('undoes and redoes the last edit', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => result.current.addStroke(0, stroke('a')));
    act(() => result.current.addStroke(0, stroke('b')));

    act(() => result.current.undo(0));
    expect(result.current.strokesOf(0).map(s => s.id)).toEqual(['a']);
    expect(result.current.canRedo(0)).toBe(true);

    act(() => result.current.redo(0));
    expect(result.current.strokesOf(0).map(s => s.id)).toEqual(['a', 'b']);
  });

  it('restores a cleared slide with undo', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => result.current.addStroke(0, stroke('a')));
    act(() => result.current.clearSlide(0));
    act(() => result.current.undo(0));
    expect(result.current.strokesOf(0).map(s => s.id)).toEqual(['a']);
  });

  // PowerPoint 처럼 실행 취소는 보고 있는 슬라이드에만 미친다.
  it('keeps a separate undo stack per slide', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => {
      result.current.addStroke(0, stroke('a'));
      result.current.addStroke(1, stroke('b'));
    });
    act(() => result.current.undo(1));
    expect(result.current.strokesOf(1)).toEqual([]);
    expect(result.current.strokesOf(0)).toHaveLength(1);
    expect(result.current.canUndo(0)).toBe(true);
  });

  it('drops the redo stack once a new stroke lands', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => result.current.addStroke(0, stroke('a')));
    act(() => result.current.undo(0));
    expect(result.current.canRedo(0)).toBe(true);
    act(() => result.current.addStroke(0, stroke('b')));
    expect(result.current.canRedo(0)).toBe(false);
  });

  it('does nothing when there is nothing to undo or redo', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => {
      result.current.undo(0);
      result.current.redo(0);
    });
    expect(result.current.strokesOf(0)).toEqual([]);
    expect(result.current.dirty).toBe(false);
  });

  // 스택이 무한히 자라면 긴 발표에서 메모리가 획 수만큼 늘어난다.
  it('caps the undo stack at the configured depth', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => {
      for (let i = 0; i < INK_UNDO_LIMIT + 10; i += 1) {
        result.current.addStroke(0, stroke(`s${i}`));
      }
    });
    act(() => {
      for (let i = 0; i < INK_UNDO_LIMIT + 10; i += 1) {
        result.current.undo(0);
      }
    });
    // 상한을 넘겨 밀려난 단계까지는 되돌아가지 못한다 — 처음 10획은 남는다.
    expect(result.current.strokesOf(0)).toHaveLength(10);
    expect(result.current.canUndo(0)).toBe(false);
  });

  it('resets to a fresh deck and forgets the history', () => {
    const {result} = renderHook(() => useSlideInk(HASHES));
    act(() => result.current.addStroke(0, stroke('a')));
    act(() => result.current.reset({2: {hash: 'cccccccc', strokes: [stroke('z')]}}));
    expect(result.current.strokesOf(0)).toEqual([]);
    expect(result.current.strokesOf(2).map(s => s.id)).toEqual(['z']);
    expect(result.current.canUndo(0)).toBe(false);
    expect(result.current.dirty).toBe(false);
  });
});
