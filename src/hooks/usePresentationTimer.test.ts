import {act, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {usePresentationTimer} from '@/hooks/usePresentationTimer';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('usePresentationTimer', () => {
  it('stays at zero until it is started', () => {
    const {result} = renderHook(() => usePresentationTimer());
    expect(result.current.running).toBe(false);
    act(() => void vi.advanceTimersByTime(5000));
    expect(result.current.elapsedMs).toBe(0);
  });

  it('starts counting on its own when asked to', () => {
    const {result} = renderHook(() => usePresentationTimer(true));
    expect(result.current.running).toBe(true);
    act(() => void vi.advanceTimersByTime(3000));
    expect(result.current.elapsedMs).toBe(3000);
  });

  it('counts up once started', () => {
    const {result} = renderHook(() => usePresentationTimer());
    act(() => result.current.start());
    act(() => void vi.advanceTimersByTime(2000));
    expect(result.current.elapsedMs).toBe(2000);
  });

  it('holds its value while paused and resumes from there', () => {
    const {result} = renderHook(() => usePresentationTimer(true));
    act(() => void vi.advanceTimersByTime(4000));
    act(() => result.current.pause());
    expect(result.current.running).toBe(false);

    act(() => void vi.advanceTimersByTime(10000));
    expect(result.current.elapsedMs).toBe(4000);

    act(() => result.current.start());
    act(() => void vi.advanceTimersByTime(1000));
    expect(result.current.elapsedMs).toBe(5000);
  });

  it('returns to zero on reset without stopping', () => {
    const {result} = renderHook(() => usePresentationTimer(true));
    act(() => void vi.advanceTimersByTime(7000));
    act(() => result.current.reset());
    expect(result.current.elapsedMs).toBe(0);
    expect(result.current.running).toBe(true);

    act(() => void vi.advanceTimersByTime(2000));
    expect(result.current.elapsedMs).toBe(2000);
  });

  it('stays reset while paused', () => {
    const {result} = renderHook(() => usePresentationTimer(true));
    act(() => void vi.advanceTimersByTime(7000));
    act(() => result.current.pause());
    act(() => result.current.reset());
    expect(result.current.elapsedMs).toBe(0);

    act(() => result.current.start());
    act(() => void vi.advanceTimersByTime(1000));
    expect(result.current.elapsedMs).toBe(1000);
  });

  it('ignores a second start while already running', () => {
    const {result} = renderHook(() => usePresentationTimer(true));
    act(() => void vi.advanceTimersByTime(3000));
    act(() => result.current.start());
    act(() => void vi.advanceTimersByTime(1000));
    // 다시 start 해도 시작 시각이 초기화되지 않는다.
    expect(result.current.elapsedMs).toBe(4000);
  });
});
