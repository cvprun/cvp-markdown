import {useRef, type PointerEvent as ReactPointerEvent} from 'react';

import {
  ERASER_RADIUS,
  HIGHLIGHTER_OPACITY,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  isDrawingTool,
  isInkTool,
} from '@/constants/slideshow';
import {
  hitTestStroke,
  simplifyPoints,
  slideRectOf,
  strokePath,
  toLogicalPoint,
  type SlideRect,
} from '@/lib/slide-ink';
import {cn} from '@/ui/cn';
import type {InkPoint, InkStroke, SlideshowTool} from '@/types/slides';

interface SlideInkLayerProps {
  /** 이 슬라이드에 이미 남아 있는 획들. */
  strokes?: readonly InkStroke[];
  /** 지금 손에 든 도구. 잉크 도구·지우개일 때만 포인터를 잡는다. */
  tool?: SlideshowTool;
  /** 새 획의 색 (`#rrggbb`). */
  color?: string;
  /** 새 획의 논리 px 굵기. */
  width?: number;
  /** false 면 잉크를 감춘다 (PowerPoint 의 "잉크 표시"). */
  visible?: boolean;
  /** 인쇄·썸네일·발표자 보기처럼 보여 주기만 하는 자리. */
  readOnly?: boolean;
  onStrokeEnd?: (stroke: InkStroke) => void;
  onErase?: (ids: string[]) => void;
  className?: string;
}

/** 새 획의 id. 세션 안에서만 유일하면 되고 순서를 담지 않는다. */
function strokeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `ink_${Math.floor(Math.random() * 1e9).toString(36)}`;
}

/**
 * 슬라이드 위에 겹치는 잉크 레이어.
 *
 * 좌표는 960×540 논리 캔버스 기준이라 `viewBox` 만으로 어떤 배율에서도 같은
 * 자리에 놓인다 — 인쇄 포털·오버뷰 축소판·발표자 보기가 같은 컴포넌트를
 * `readOnly` 로 재사용하는 이유다.
 *
 * 그리는 중에는 setState 를 하지 않는다. pointermove 는 한 획에 수백 번 오므로
 * 그때마다 리렌더하면 슬라이드 본문(마크다운 트리 전체)이 함께 다시 그려진다.
 * 진행 중인 획은 ref 로 잡은 `<path>` 의 `d` 속성만 직접 갱신하고, 손을 뗄 때
 * 한 번 `onStrokeEnd` 로 커밋한다.
 */
export default function SlideInkLayer({
  strokes = [],
  tool = 'arrow',
  color = '#ef4444',
  width = 4,
  visible = true,
  readOnly = false,
  onStrokeEnd,
  onErase,
  className,
}: SlideInkLayerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const liveRef = useRef<SVGPathElement>(null);
  const pointsRef = useRef<InkPoint[]>([]);
  const rectRef = useRef<SlideRect | null>(null);
  /**
   * 진행 중인 제스처의 포인터 id. 획을 그리는 동안 들어온 두 번째 포인터는
   * 전부 무시한다 — 스타일러스로 그리는 중에 닿는 손바닥이 대표적이다.
   */
  const pointerRef = useRef<number | null>(null);
  /** 한 번의 지우개 제스처에서 이미 지운 획 — 같은 획을 두 번 통보하지 않는다. */
  const erasedRef = useRef<Set<string>>(new Set());

  const active = !readOnly && isDrawingTool(tool);
  const drawing = active && isInkTool(tool);

  const pointOf = (event: ReactPointerEvent<SVGSVGElement>): InkPoint | null => {
    const rect = rectRef.current;
    return rect ? toLogicalPoint(event, rect) : null;
  };

  const eraseAt = (point: InkPoint) => {
    const hits = strokes
      .filter(
        stroke =>
          !erasedRef.current.has(stroke.id) &&
          hitTestStroke(stroke, point, ERASER_RADIUS)
      )
      .map(stroke => stroke.id);
    if (hits.length === 0) {
      return;
    }
    hits.forEach(id => erasedRef.current.add(id));
    onErase?.(hits);
  };

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!active || pointerRef.current !== null) {
      return;
    }
    // 그리는 동안 페이지가 스크롤되거나 확대되면 획이 끊긴다.
    event.preventDefault();
    const node = svgRef.current;
    if (!node) {
      return;
    }
    rectRef.current = slideRectOf(node);
    pointerRef.current = event.pointerId;
    node.setPointerCapture?.(event.pointerId);

    const point = pointOf(event);
    if (!point) {
      return;
    }
    if (drawing) {
      pointsRef.current = [point];
      liveRef.current?.setAttribute('d', strokePath(pointsRef.current));
      return;
    }
    erasedRef.current = new Set();
    eraseAt(point);
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (pointerRef.current !== event.pointerId) {
      return;
    }
    const point = pointOf(event);
    if (!point) {
      return;
    }
    if (drawing) {
      pointsRef.current.push(point);
      liveRef.current?.setAttribute('d', strokePath(pointsRef.current));
      return;
    }
    eraseAt(point);
  };

  const endStroke = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (pointerRef.current !== event.pointerId) {
      return;
    }
    pointerRef.current = null;
    rectRef.current = null;
    svgRef.current?.releasePointerCapture?.(event.pointerId);

    if (!drawing) {
      erasedRef.current = new Set();
      return;
    }
    const points = simplifyPoints(pointsRef.current);
    pointsRef.current = [];
    liveRef.current?.setAttribute('d', '');
    if (points.length === 0) {
      return;
    }
    onStrokeEnd?.({
      id: strokeId(),
      tool: tool === 'highlighter' ? 'highlighter' : 'pen',
      color,
      width,
      points,
    });
  };

  if (!visible) {
    return null;
  }

  return (
    <svg
      ref={svgRef}
      data-testid="slide-ink-layer"
      data-active={active ? 'on' : 'off'}
      viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`}
      // 도구를 들지 않았으면 포인터를 통과시킨다 — 그래야 아래 슬라이드의
      // "클릭하면 다음 장" 과 링크가 살아 있다.
      className={cn(
        'absolute inset-0 h-full w-full',
        active ? 'cursor-crosshair' : 'pointer-events-none',
        className
      )}
      style={active ? {touchAction: 'none'} : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endStroke}
      onPointerCancel={endStroke}
    >
      {strokes.map(stroke => (
        <path
          key={stroke.id}
          d={strokePath(stroke.points)}
          fill="none"
          stroke={stroke.color}
          strokeWidth={stroke.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          // 획 하나를 path 하나로 그리므로 자기 자신과 겹쳐도 진해지지 않는다.
          strokeOpacity={stroke.tool === 'highlighter' ? HIGHLIGHTER_OPACITY : 1}
        />
      ))}
      <path
        ref={liveRef}
        data-testid="slide-ink-live"
        d=""
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={tool === 'highlighter' ? HIGHLIGHTER_OPACITY : 1}
      />
    </svg>
  );
}
