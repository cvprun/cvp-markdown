import {useState, type ReactNode} from 'react';

import {useMediaQuery} from '@/hooks/useMediaQuery';
import {cn} from '@/ui/cn';
import type {SlideTransition as SlideTransitionKind} from '@/types/slides';

interface SlideTransitionProps {
  /** 현재 슬라이드 인덱스 — 변경되면 전환이 발생하고, 증감으로 방향을 판별한다. */
  index: number;
  /** 적용할 전환 효과. */
  transition: SlideTransitionKind;
  children: ReactNode;
}

type Phase = 'enter' | 'exit';

/** (효과, 방향, 단계) → 애니메이션 클래스. `none` 은 빈 문자열. */
function animationClass(
  transition: SlideTransitionKind,
  forward: boolean,
  phase: Phase
): string {
  switch (transition) {
    case 'slide-left':
      if (phase === 'enter') {
        return forward ? 'st-in-right' : 'st-in-left';
      }
      return forward ? 'st-out-left' : 'st-out-right';
    case 'slide-right':
      if (phase === 'enter') {
        return forward ? 'st-in-left' : 'st-in-right';
      }
      return forward ? 'st-out-right' : 'st-out-left';
    case 'slide-up':
      if (phase === 'enter') {
        return forward ? 'st-in-up' : 'st-in-down';
      }
      return forward ? 'st-out-up' : 'st-out-down';
    case 'slide-down':
      if (phase === 'enter') {
        return forward ? 'st-in-down' : 'st-in-up';
      }
      return forward ? 'st-out-down' : 'st-out-up';
    case 'fade':
      return phase === 'enter' ? 'st-fade-in' : 'st-fade-out';
    case 'zoom':
      return phase === 'enter' ? 'st-zoom-in' : 'st-zoom-out';
    default:
      return '';
  }
}

interface ExitState {
  key: number;
  node: ReactNode;
  forward: boolean;
}

/**
 * 슬라이드 전환 오케스트레이터.
 *
 * `index` 가 바뀌면 직전에 렌더된 슬라이드를 나가는(exit) 레이어로 유지한 채
 * 새 슬라이드를 들어오는(enter) 레이어로 애니메이션한다. 방향은 인덱스 증감으로
 * 판별해(다음=정방향, 이전=역방향) 전환을 반전한다. `prefers-reduced-motion`
 * 또는 `transition="none"` 이면 애니메이션 없이 즉시 교체한다.
 */
export default function SlideTransition({
  index,
  transition,
  children,
}: SlideTransitionProps) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const animate = !reduced && transition !== 'none';

  // 현재 표시 중인 슬라이드(인덱스+노드)를 상태로 들고 있다가, 인덱스가 바뀌면
  // 직전 노드를 나가는 레이어로 승격한다("adjusting state during render" 패턴 —
  // ref 대신 state 를 써서 렌더 중 ref 접근을 피한다).
  const [displayedIndex, setDisplayedIndex] = useState(index);
  const [displayedNode, setDisplayedNode] = useState<ReactNode>(children);
  const [exit, setExit] = useState<ExitState | null>(null);

  if (displayedIndex !== index) {
    const forward = index > displayedIndex;
    setExit(animate ? {key: displayedIndex, node: displayedNode, forward} : null);
    setDisplayedIndex(index);
    setDisplayedNode(children);
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {exit && (
        <div
          key={`exit-${exit.key}`}
          className={cn(
            'slidetr-layer',
            animationClass(transition, exit.forward, 'exit')
          )}
          onAnimationEnd={() => setExit(null)}
          aria-hidden="true"
        >
          {exit.node}
        </div>
      )}
      <div
        key={`enter-${index}`}
        className={cn(
          'slidetr-layer',
          animate && 'slidetr-content-motion',
          animate && exit && animationClass(transition, exit.forward, 'enter')
        )}
      >
        {children}
      </div>
    </div>
  );
}
