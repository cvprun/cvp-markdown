import {SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
import type {
  DeckInk,
  InkPoint,
  InkStroke,
  SlideSource,
  WikiPageInkDocument,
} from '@/types/slides';

// ---------------------------------------------------------------------------
// 발표 잉크의 기하·직렬화. 좌표는 전부 960×540 논리 캔버스 기준이다 —
// SlideScaler 가 캔버스를 transform: scale 로만 키우므로, 논리 좌표로 저장한
// 획은 창 크기·전체화면·확대·인쇄·썸네일 어디서나 같은 자리에 놓인다.
// ---------------------------------------------------------------------------

/** 화면에 실제로 그려진 캔버스의 사각형. `getBoundingClientRect()` 결과면 된다. */
export interface SlideRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 좌표 역산에 필요한 포인터 정보만. PointerEvent 를 그대로 넘길 수 있다. */
export interface SlidePointerLike {
  clientX: number;
  clientY: number;
  pressure?: number;
}

/** 소수점 둘째 자리까지만 남긴다 — 저장 크기를 줄이고 렌더 결과는 같다. */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 캔버스 노드의 화면 사각형. 드래그 중에는 한 번 재서 재사용한다. */
export function slideRectOf(element: Element): SlideRect {
  const rect = element.getBoundingClientRect();
  return {left: rect.left, top: rect.top, width: rect.width, height: rect.height};
}

/**
 * 포인터 위치를 논리 좌표로 되돌린다.
 *
 * 실측 사각형에는 스케일·확대·전체화면이 이미 반영되어 있으므로 변환 행렬을
 * 따로 들고 다닐 필요가 없다 — 이 한 곳이 화면 좌표계와 잉크 좌표계의 유일한
 * 접점이다.
 */
export function toLogicalPoint(event: SlidePointerLike, rect: SlideRect): InkPoint {
  if (rect.width === 0 || rect.height === 0) {
    return {x: 0, y: 0};
  }
  const point: InkPoint = {
    x: round2(((event.clientX - rect.left) / rect.width) * SLIDE_WIDTH),
    y: round2(((event.clientY - rect.top) / rect.height) * SLIDE_HEIGHT),
  };
  // 필압은 마우스면 0.5 로 고정되어 의미가 없다. 스타일러스 값만 싣는다.
  if (event.pressure !== undefined && event.pressure > 0 && event.pressure !== 0.5) {
    point.p = round2(event.pressure);
  }
  return point;
}

/**
 * 점 목록을 SVG `d` 문자열로 만든다.
 *
 * 3점 이상이면 각 점을 제어점으로, 이웃한 두 점의 중점을 끝점으로 하는 이차
 * 베지어를 이어 붙여(중점 스무딩) 꺾인 폴리라인 대신 매끄러운 곡선을 얻는다.
 * 점 하나는 길이 0 의 선분이며, `stroke-linecap: round` 가 이를 점으로 그린다.
 */
export function strokePath(points: readonly InkPoint[]): string {
  if (points.length === 0) {
    return '';
  }
  const first = points[0];
  if (points.length === 1) {
    return `M ${first.x} ${first.y} L ${first.x} ${first.y}`;
  }
  if (points.length === 2) {
    return `M ${first.x} ${first.y} L ${points[1].x} ${points[1].y}`;
  }

  let path = `M ${first.x} ${first.y}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const control = points[i];
    const next = points[i + 1];
    path += ` Q ${control.x} ${control.y} ${round2((control.x + next.x) / 2)} ${round2(
      (control.y + next.y) / 2
    )}`;
  }
  const last = points[points.length - 1];
  return `${path} L ${last.x} ${last.y}`;
}

function distanceSquared(a: InkPoint, b: InkPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/** 점 `p` 에서 선분 `a`–`b` 까지의 거리. */
export function pointSegmentDistance(p: InkPoint, a: InkPoint, b: InkPoint): number {
  const lengthSquared = distanceSquared(a, b);
  if (lengthSquared === 0) {
    return Math.sqrt(distanceSquared(p, a));
  }
  // 선분 위로 투영한 매개변수를 [0,1] 로 잘라 끝점 밖은 끝점까지의 거리로 만든다.
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / lengthSquared)
  );
  return Math.sqrt(
    distanceSquared(p, {x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y)})
  );
}

/** Ramer–Douglas–Peucker — 원래 곡선에서 `tolerance` 이상 벗어나지 않게 점을 줄인다. */
function rdp(points: readonly InkPoint[], tolerance: number): InkPoint[] {
  if (points.length < 3) {
    return [...points];
  }
  const first = points[0];
  const last = points[points.length - 1];
  let farthest = 0;
  let maxDistance = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const distance = pointSegmentDistance(points[i], first, last);
    if (distance > maxDistance) {
      maxDistance = distance;
      farthest = i;
    }
  }
  if (maxDistance <= tolerance) {
    return [first, last];
  }
  const head = rdp(points.slice(0, farthest + 1), tolerance);
  const tail = rdp(points.slice(farthest), tolerance);
  return [...head.slice(0, -1), ...tail];
}

/**
 * 커밋 직전에 점을 줄인다 — 촘촘한 원시 좌표를 그대로 저장하면 획 하나가
 * 수백 점이 되어 1 MiB 상한을 빠르게 소진한다.
 *
 * 최소 간격 필터로 제자리 떨림을 걷어낸 뒤 RDP 로 직선 구간을 접는다. 마지막
 * 점은 항상 남긴다(획이 끝난 자리가 달라지면 안 된다).
 */
export function simplifyPoints(
  points: readonly InkPoint[],
  tolerance = 0.6,
  minDistance = 1
): InkPoint[] {
  if (points.length <= 2) {
    return [...points];
  }
  const spaced: InkPoint[] = [points[0]];
  const minSquared = minDistance * minDistance;
  for (let i = 1; i < points.length - 1; i += 1) {
    if (distanceSquared(points[i], spaced[spaced.length - 1]) >= minSquared) {
      spaced.push(points[i]);
    }
  }
  spaced.push(points[points.length - 1]);
  return rdp(spaced, tolerance);
}

/**
 * 지우개가 이 획에 닿았는가. 획을 이루는 선분 중 하나라도 판정 원 안에 있으면
 * 지운다 — 굵은 획일수록 판정도 넓어야 눈에 보이는 대로 지워진다.
 */
export function hitTestStroke(
  stroke: InkStroke,
  point: InkPoint,
  radius: number
): boolean {
  const threshold = radius + stroke.width / 2;
  const {points} = stroke;
  if (points.length === 0) {
    return false;
  }
  if (points.length === 1) {
    return Math.sqrt(distanceSquared(point, points[0])) <= threshold;
  }
  for (let i = 0; i < points.length - 1; i += 1) {
    if (pointSegmentDistance(point, points[i], points[i + 1]) <= threshold) {
      return true;
    }
  }
  return false;
}

/**
 * 슬라이드 본문의 해시 (FNV-1a 32bit → hex 8자).
 *
 * 저장한 잉크를 되돌릴 때 "이 잉크가 어느 슬라이드의 것이었나"를 답한다.
 * 보안용이 아니므로 충돌 저항은 필요 없고, 동기·의존성 없음이 조건이다
 * (crypto.subtle 은 비동기라 렌더 경로에서 쓸 수 없다).
 */
export function hashSlide(content: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i += 1) {
    hash ^= content.charCodeAt(i);
    // FNV prime 16777619 곱셈을 32bit 로 유지한다 (Math.imul 이 오버플로를 접는다).
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** 스트로크가 하나도 없는가. "유지"를 골라도 저장할 것이 없는 상태다. */
export function isInkEmpty(deck: DeckInk): boolean {
  return Object.values(deck).every(slide => slide.strokes.length === 0);
}

/** 세션 상태를 저장 형식으로. 빈 슬라이드는 싣지 않고 index 오름차순으로 둔다. */
export function serializeDeckInk(deck: DeckInk): WikiPageInkDocument {
  const slides = Object.entries(deck)
    .map(([index, slide]) => ({index: Number(index), ...slide}))
    .filter(slide => slide.strokes.length > 0)
    .sort((a, b) => a.index - b.index)
    .map(slide => ({index: slide.index, hash: slide.hash, strokes: slide.strokes}));
  return {version: 1, slides};
}

/**
 * 저장한 잉크를 현재 덱 위로 되돌린다.
 *
 * 본문 해시가 같은 슬라이드를 먼저 전부 짝지은 뒤(재배열·삽입에 견딘다), 남은
 * 것만 같은 index 로 붙인다(본문을 조금 고친 슬라이드). 둘 다 실패한 잉크는
 * 버린다 — 재배열과 수정이 겹친 슬라이드는 잉크 위치 자체가 의미를 잃는다.
 *
 * 해시 짝짓기를 index 폴백보다 먼저 다 끝내야 한다. 섞어서 실행하면 앞선 잉크가
 * index 로 자리를 차지해 뒤에 오는 정확한 해시 짝을 밀어낸다.
 */
export function restoreDeckInk(
  doc: WikiPageInkDocument | null | undefined,
  slides: readonly SlideSource[]
): DeckInk {
  const restored: DeckInk = {};
  if (!doc || !Array.isArray(doc.slides)) {
    return restored;
  }

  const hashes = slides.map(slide => hashSlide(slide.content));
  const taken = new Set<number>();
  const pending: typeof doc.slides = [];

  for (const entry of doc.slides) {
    if (!entry || !Array.isArray(entry.strokes) || entry.strokes.length === 0) {
      continue;
    }
    const match = hashes.findIndex(
      (hash, index) => hash === entry.hash && !taken.has(index)
    );
    if (match === -1) {
      pending.push(entry);
      continue;
    }
    taken.add(match);
    restored[match] = {hash: hashes[match], strokes: entry.strokes};
  }

  for (const entry of pending) {
    const index = entry.index;
    if (!Number.isInteger(index) || index < 0 || index >= slides.length) {
      continue;
    }
    if (taken.has(index)) {
      continue;
    }
    taken.add(index);
    restored[index] = {hash: hashes[index], strokes: entry.strokes};
  }

  return restored;
}

/** 저장 문서의 바이트 크기 — `MAX_INK_BYTES` 와 견주기 위한 값이다. */
export function inkByteSize(doc: WikiPageInkDocument): number {
  return new TextEncoder().encode(JSON.stringify(doc)).length;
}
