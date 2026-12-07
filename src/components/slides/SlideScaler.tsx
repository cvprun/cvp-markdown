import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import {SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
import {cn} from '@/ui/cn';

// 논리 크기(960×540)는 constants/slideshow 가 소유한다 — 잉크 좌표 변환
// (lib/slide-ink)도 같은 값을 써야 하고, lib 가 컴포넌트를 import 할 수는 없다.
// 필요한 쪽은 상수 모듈에서 직접 가져간다.

/** 논리 좌표의 한 점 — 확대 시 화면 한가운데에 올 자리. */
export interface SlideOrigin {
  x: number;
  y: number;
}

interface SlideScalerProps {
  children: React.ReactNode;
  /** 1 이면 확대 없음. 2 면 슬라이드의 절반 폭만 화면을 채운다. */
  zoom?: number;
  /** 확대했을 때 화면 중앙에 둘 논리 좌표. 기본은 슬라이드 한가운데. */
  origin?: SlideOrigin;
  /** true 면 드래그로 확대 영역을 옮긴다 (`onPan` 으로 통보). */
  pannable?: boolean;
  /** 드래그 이동량 — 화면 px 이 아니라 **논리 단위**로 환산해 준다. */
  onPan?: (delta: SlideOrigin) => void;
  /** 바깥 컨테이너에 적용할 추가 클래스. */
  className?: string;
}

/** 확대 상태에서 슬라이드 밖(빈 공간)이 보이지 않도록 중심을 가둔다. */
function clampOrigin(origin: SlideOrigin, zoom: number): SlideOrigin {
  // 배율 z 에서는 슬라이드의 1/z 만 화면에 들어온다 — 중심이 가장자리로부터
  // 그 절반보다 가까워지면 슬라이드 밖이 드러난다.
  const halfWidth = SLIDE_WIDTH / zoom / 2;
  const halfHeight = SLIDE_HEIGHT / zoom / 2;
  return {
    x: Math.min(Math.max(origin.x, halfWidth), SLIDE_WIDTH - halfWidth),
    y: Math.min(Math.max(origin.y, halfHeight), SLIDE_HEIGHT - halfHeight),
  };
}

/**
 * 960×540 고정 캔버스를 부모 영역 안에 가장 크게 맞춰 배치한다.
 *
 * 콘텐츠는 뷰포트 크기와 무관하게 항상 동일한 구도로 렌더되고 `transform: scale`
 * 로만 확대/축소된다. 덕분에 발표 화면과 인쇄가 같은 비율·레이아웃을 공유한다.
 *
 * 발표 중 확대(PowerPoint 의 돋보기)도 같은 transform 에 얹는다 — 별도의 좌표계를
 * 만들지 않으므로 잉크·레이저의 좌표 역산(`getBoundingClientRect` 기준)이 확대
 * 중에도 그대로 맞는다.
 */
export default function SlideScaler({
  children,
  zoom = 1,
  origin,
  pannable = false,
  onPan,
  className,
}: SlideScalerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  /** 팬 드래그의 직전 화면 좌표. 진행 중이 아니면 null. */
  const dragRef = useRef<{id: number; x: number; y: number} | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) {
      return;
    }
    const update = () => {
      const {width, height} = node.getBoundingClientRect();
      if (width === 0 || height === 0) {
        return;
      }
      setFit(Math.min(width / SLIDE_WIDTH, height / SLIDE_HEIGHT));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const scale = fit * zoom;
  const center = clampOrigin(origin ?? {x: SLIDE_WIDTH / 2, y: SLIDE_HEIGHT / 2}, zoom);
  // transform 은 오른쪽부터 적용된다 — 먼저 scale 로 키운 뒤, 화면 px 단위로
  // 밀어 중심점이 컨테이너 한가운데 오게 한다.
  const offsetX = (SLIDE_WIDTH / 2 - center.x) * scale;
  const offsetY = (SLIDE_HEIGHT / 2 - center.y) * scale;

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pannable || zoom <= 1) {
      return;
    }
    dragRef.current = {id: event.pointerId, x: event.clientX, y: event.clientY};
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId || scale === 0) {
      return;
    }
    // 화면에서 끈 거리를 논리 단위로 되돌린다. 확대할수록 같은 픽셀이 더
    // 작은 논리 거리에 해당한다.
    onPan?.({
      x: (event.clientX - drag.x) / scale,
      y: (event.clientY - drag.y) / scale,
    });
    dragRef.current = {id: event.pointerId, x: event.clientX, y: event.clientY};
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id !== event.pointerId) {
      return;
    }
    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const panning = pannable && zoom > 1;

  return (
    <div
      ref={containerRef}
      data-testid="slide-scaler"
      // 확대하면 캔버스가 컨테이너보다 커진다 — 잘라내지 않으면 옆 화면을 덮는다.
      className={cn(
        'flex min-h-0 flex-1 items-center justify-center overflow-hidden',
        panning && 'cursor-grab active:cursor-grabbing',
        className
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div
        data-testid="slide-canvas"
        className="relative shrink-0 overflow-hidden"
        style={{
          width: SLIDE_WIDTH,
          height: SLIDE_HEIGHT,
          transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
