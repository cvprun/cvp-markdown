import {useEffect, useRef, type PointerEvent as ReactPointerEvent} from 'react';

import {MAGNIFIER_ZOOM, SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
import {slideRectOf, toLogicalPoint} from '@/lib/slide-ink';
import {cn} from '@/ui/cn';
import type {InkPoint} from '@/types/slides';

interface SlideZoomPickerProps {
  /** 고를 영역의 크기를 정하는 배율. 2 면 슬라이드의 1/2 폭이 선택된다. */
  zoom?: number;
  /** 영역을 고르면 그 중심(논리 좌표)으로 호출된다. */
  onPick?: (center: InkPoint) => void;
  className?: string;
}

/** 선택 사각형이 슬라이드 밖으로 나가지 않게 중심을 가둔다. */
function clampCenter(point: InkPoint, halfWidth: number, halfHeight: number): InkPoint {
  return {
    x: Math.min(Math.max(point.x, halfWidth), SLIDE_WIDTH - halfWidth),
    y: Math.min(Math.max(point.y, halfHeight), SLIDE_HEIGHT - halfHeight),
  };
}

/**
 * 돋보기 모드 — 슬라이드를 어둡게 덮고, 커서를 따라다니는 밝은 사각형으로
 * 확대할 영역을 고른다 (PowerPoint 의 "슬라이드 확대").
 *
 * 어둡게 덮는 것과 구멍을 뚫는 것을 한 `<path>` 로 처리한다: 바깥 사각형과 안쪽
 * 사각형을 두 subpath 로 두고 `fill-rule=evenodd` 를 주면 겹친 부분이 비어
 * 보인다. 마스크 요소를 따로 두는 것보다 갱신할 속성이 하나뿐이라 가볍다.
 */
export default function SlideZoomPicker({
  zoom = MAGNIFIER_ZOOM,
  onPick,
  className,
}: SlideZoomPickerProps) {
  const rootRef = useRef<SVGSVGElement>(null);
  const shadeRef = useRef<SVGPathElement>(null);
  const frameRef = useRef<SVGRectElement>(null);
  const centerRef = useRef<InkPoint>({x: SLIDE_WIDTH / 2, y: SLIDE_HEIGHT / 2});

  const halfWidth = SLIDE_WIDTH / zoom / 2;
  const halfHeight = SLIDE_HEIGHT / zoom / 2;

  useEffect(() => {
    const root = rootRef.current;
    const shade = shadeRef.current;
    const frame = frameRef.current;
    if (!root || !shade || !frame) {
      return;
    }

    let request = 0;
    // 예약 여부는 핸들이 아니라 이 플래그로 판단한다 — `request =
    // requestAnimationFrame(paint)` 는 콜백이 **돌아온 뒤** 핸들을 대입하므로,
    // 콜백 안에서 핸들을 0 으로 되돌려도 곧바로 덮어써져 다음 예약이 막힌다.
    let scheduled = false;
    let pending: InkPoint | null = null;

    const paint = () => {
      scheduled = false;
      if (!pending) {
        return;
      }
      const center = clampCenter(pending, halfWidth, halfHeight);
      pending = null;
      centerRef.current = center;

      const left = center.x - halfWidth;
      const top = center.y - halfHeight;
      const width = halfWidth * 2;
      const height = halfHeight * 2;
      shade.setAttribute(
        'd',
        `M 0 0 H ${SLIDE_WIDTH} V ${SLIDE_HEIGHT} H 0 Z ` +
          `M ${left} ${top} H ${left + width} V ${top + height} H ${left} Z`
      );
      frame.setAttribute('x', String(left));
      frame.setAttribute('y', String(top));
      frame.setAttribute('width', String(width));
      frame.setAttribute('height', String(height));
    };

    const handleMove = (event: PointerEvent) => {
      pending = toLogicalPoint(event, slideRectOf(root));
      if (!scheduled) {
        scheduled = true;
        request = requestAnimationFrame(paint);
      }
    };

    // 커서가 아직 움직이지 않았어도 가운데 사각형을 그려 둔다.
    pending = centerRef.current;
    paint();

    window.addEventListener('pointermove', handleMove);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      if (scheduled) {
        cancelAnimationFrame(request);
      }
    };
  }, [halfWidth, halfHeight]);

  const handleClick = (event: ReactPointerEvent<SVGSVGElement>) => {
    const root = rootRef.current;
    if (!root) {
      return;
    }
    onPick?.(
      clampCenter(toLogicalPoint(event, slideRectOf(root)), halfWidth, halfHeight)
    );
  };

  return (
    <svg
      ref={rootRef}
      data-testid="slide-zoom-picker"
      viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`}
      className={cn('absolute inset-0 z-10 h-full w-full cursor-zoom-in', className)}
      onPointerDown={handleClick}
    >
      <path ref={shadeRef} d="" fillRule="evenodd" fill="#000" fillOpacity="0.55" />
      <rect
        ref={frameRef}
        x="0"
        y="0"
        width="0"
        height="0"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeDasharray="8 6"
      />
    </svg>
  );
}
