import {useCallback, useEffect, useRef, useState} from 'react';

export interface PresentationTimer {
  /** 시작 이후 흐른 시간(ms). 일시정지 중에는 멈춰 있다. */
  elapsedMs: number;
  running: boolean;
  start: () => void;
  pause: () => void;
  /** 0 으로 되돌린다. 진행 중이었으면 계속 진행한다. */
  reset: () => void;
}

/**
 * 발표 경과 시간. 1초마다 값을 갱신한다.
 *
 * 누적 시간을 tick 마다 더하지 않고 "돌기 시작한 시각"과의 차이로 계산한다 —
 * 탭이 백그라운드로 내려가면 브라우저가 타이머를 늦추므로, tick 을 세는 방식은
 * 발표가 길어질수록 실제보다 짧아진다.
 *
 * 시각을 읽고 ref 를 건드리는 일은 전부 effect 안에서 한다. 렌더 중에
 * `Date.now()` 를 부르거나 ref 를 쓰면 같은 입력에 다른 결과가 나오고,
 * `react-hooks/purity` 가 그것을 막는다.
 */
export function usePresentationTimer(autoStart = false): PresentationTimer {
  const [running, setRunning] = useState(autoStart);
  const [elapsedMs, setElapsedMs] = useState(0);
  /** 이번에 돌기 시작한 시각. 멈춰 있으면 null. */
  const startedAtRef = useRef<number | null>(null);
  /** 이전 구간까지 쌓인 시간 — 일시정지로 끊긴 조각들의 합. */
  const bankedRef = useRef(0);

  useEffect(() => {
    if (!running) {
      return;
    }
    startedAtRef.current = Date.now();

    const tick = () => {
      const startedAt = startedAtRef.current;
      setElapsedMs(
        bankedRef.current + (startedAt === null ? 0 : Date.now() - startedAt)
      );
    };
    tick();
    const timer = setInterval(tick, 1000);

    return () => {
      clearInterval(timer);
      // 멈추거나 화면을 떠날 때 이번 구간을 쌓아 둔다 — 재개하면 여기서 잇는다.
      const startedAt = startedAtRef.current;
      if (startedAt !== null) {
        bankedRef.current += Date.now() - startedAt;
        startedAtRef.current = null;
      }
    };
  }, [running]);

  const start = useCallback(() => setRunning(true), []);
  const pause = useCallback(() => setRunning(false), []);

  const reset = useCallback(() => {
    bankedRef.current = 0;
    // 진행 중이면 기준 시각만 지금으로 당긴다 (멈추지 않는다).
    if (startedAtRef.current !== null) {
      startedAtRef.current = Date.now();
    }
    setElapsedMs(0);
  }, []);

  return {elapsedMs, running, start, pause, reset};
}
