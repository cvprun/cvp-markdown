import {useEffect, useRef} from 'react';

import {LASER_RADIUS, SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
import {slideRectOf, toLogicalPoint} from '@/lib/slide-ink';
import {cn} from '@/ui/cn';

interface SlideLaserPointerProps {
  /** false 면 아무것도 그리지 않는다. */
  active?: boolean;
  /** 점 색. 기본은 PowerPoint 의 빨간 레이저. */
  color?: string;
  className?: string;
}

/**
 * 레이저 포인터 오버레이 — 커서를 따라다니는 빛나는 점.
 *
 * 저장하지도 동기화하지도 않는 순수한 화면 효과다. 마우스 좌표를 state 로 두면
 * 포인터를 움직일 때마다 발표 화면 전체가 리렌더되므로, 위치는 rAF 안에서 ref
 * 로 잡은 노드의 `transform` 만 갱신한다.
 */
export default function SlideLaserPointer({
  active = false,
  color = '#ef4444',
  className,
}: SlideLaserPointerProps) {
  const rootRef = useRef<SVGSVGElement>(null);
  const dotRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const dot = dotRef.current;
    if (!active || !root || !dot) {
      return;
    }

    let frame = 0;
    // 예약 여부는 핸들이 아니라 이 플래그로 판단한다 — `frame =
    // requestAnimationFrame(paint)` 는 콜백이 **돌아온 뒤** 핸들을 대입하므로,
    // 콜백 안에서 핸들을 0 으로 되돌려도 곧바로 덮어써져 다음 예약이 막힌다.
    let scheduled = false;
    let pending: {x: number; y: number} | null = null;

    const paint = () => {
      scheduled = false;
      if (!pending) {
        return;
      }
      dot.setAttribute('transform', `translate(${pending.x} ${pending.y})`);
      dot.setAttribute('opacity', '1');
      pending = null;
    };

    const handleMove = (event: PointerEvent) => {
      // 캔버스 사각형은 매 프레임 달라질 수 있다(전체화면 전환·확대). 이동
      // 자체가 드물지 않으므로 rAF 안에서 한 번만 재도 충분하다.
      pending = toLogicalPoint(event, slideRectOf(root));
      if (!scheduled) {
        scheduled = true;
        frame = requestAnimationFrame(paint);
      }
    };

    window.addEventListener('pointermove', handleMove);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      if (scheduled) {
        cancelAnimationFrame(frame);
      }
    };
  }, [active]);

  if (!active) {
    return null;
  }

  return (
    <svg
      ref={rootRef}
      data-testid="slide-laser"
      viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`}
      // 포인터를 삼키면 아래의 레이아웃 링크와 컨텍스트 메뉴가 동작하지 않는다.
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
    >
      {/* 처음 움직이기 전까지는 (0,0) 에 점이 찍혀 있지 않도록 감춰 둔다. */}
      <g ref={dotRef} opacity="0">
        <circle r={LASER_RADIUS * 2} fill={color} opacity="0.25" />
        <circle r={LASER_RADIUS} fill={color} />
      </g>
    </svg>
  );
}
