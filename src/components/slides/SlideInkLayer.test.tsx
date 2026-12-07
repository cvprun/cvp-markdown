import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

import SlideInkLayer from '@/components/slides/SlideInkLayer';
import {SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
import type {InkStroke} from '@/types/slides';

// jsdom 은 포인터 캡처도 레이아웃도 구현하지 않는다. 캡처는 no-op 으로 두고,
// 사각형은 논리 캔버스와 1:1 로 고정해 clientX/Y 를 그대로 논리 좌표로 읽는다.
beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.getBoundingClientRect = vi.fn(
    () =>
      ({
        left: 0,
        top: 0,
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
        right: SLIDE_WIDTH,
        bottom: SLIDE_HEIGHT,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect
  );
});

const layer = () => screen.getByTestId('slide-ink-layer');
const live = () => screen.getByTestId('slide-ink-live');

function draw(points: Array<[number, number]>, pointerId = 1) {
  const node = layer();
  fireEvent.pointerDown(node, {
    pointerId,
    clientX: points[0][0],
    clientY: points[0][1],
  });
  for (const [x, y] of points.slice(1)) {
    fireEvent.pointerMove(node, {pointerId, clientX: x, clientY: y});
  }
  const last = points[points.length - 1];
  fireEvent.pointerUp(node, {pointerId, clientX: last[0], clientY: last[1]});
}

function stroke(id: string, extra: Partial<InkStroke> = {}): InkStroke {
  return {
    id,
    tool: 'pen',
    color: '#ef4444',
    width: 4,
    points: [
      {x: 0, y: 100},
      {x: 200, y: 100},
    ],
    ...extra,
  };
}

describe('SlideInkLayer', () => {
  it('renders saved strokes as paths', () => {
    const {container} = render(<SlideInkLayer strokes={[stroke('a'), stroke('b')]} />);
    // 저장된 획 2개 + 진행 중인 획을 담는 빈 path 1개
    expect(container.querySelectorAll('path')).toHaveLength(3);
  });

  it('commits a drawn stroke in logical coordinates', () => {
    const onStrokeEnd = vi.fn();
    render(<SlideInkLayer tool="pen" onStrokeEnd={onStrokeEnd} />);
    draw([
      [100, 100],
      [200, 100],
      [300, 100],
    ]);

    expect(onStrokeEnd).toHaveBeenCalledOnce();
    const committed = onStrokeEnd.mock.calls[0][0] as InkStroke;
    expect(committed.tool).toBe('pen');
    expect(committed.points[0]).toEqual({x: 100, y: 100});
    expect(committed.points[committed.points.length - 1]).toEqual({x: 300, y: 100});
  });

  it('carries the current color and width into the new stroke', () => {
    const onStrokeEnd = vi.fn();
    render(
      <SlideInkLayer
        tool="highlighter"
        color="#eab308"
        width={20}
        onStrokeEnd={onStrokeEnd}
      />
    );
    draw([
      [10, 10],
      [40, 10],
    ]);
    expect(onStrokeEnd.mock.calls[0][0]).toMatchObject({
      tool: 'highlighter',
      color: '#eab308',
      width: 20,
    });
  });

  // 그리는 동안 리렌더가 없어야 하므로, 진행 중인 획은 path 속성만 갱신된다.
  it('updates the live path while drawing and clears it on commit', () => {
    render(<SlideInkLayer tool="pen" onStrokeEnd={vi.fn()} />);
    const node = layer();
    fireEvent.pointerDown(node, {pointerId: 1, clientX: 10, clientY: 20});
    fireEvent.pointerMove(node, {pointerId: 1, clientX: 60, clientY: 20});
    expect(live().getAttribute('d')).toBe('M 10 20 L 60 20');
    fireEvent.pointerUp(node, {pointerId: 1, clientX: 60, clientY: 20});
    expect(live().getAttribute('d')).toBe('');
  });

  it('records a tap as a single-point dot', () => {
    const onStrokeEnd = vi.fn();
    render(<SlideInkLayer tool="pen" onStrokeEnd={onStrokeEnd} />);
    const node = layer();
    fireEvent.pointerDown(node, {pointerId: 1, clientX: 42, clientY: 24});
    fireEvent.pointerUp(node, {pointerId: 1, clientX: 42, clientY: 24});
    expect(onStrokeEnd.mock.calls[0][0].points).toEqual([{x: 42, y: 24}]);
  });

  it('erases the strokes the eraser passes over', () => {
    const onErase = vi.fn();
    render(
      <SlideInkLayer
        tool="eraser"
        strokes={[stroke('a'), stroke('b', {points: [{x: 500, y: 500}]})]}
        onErase={onErase}
      />
    );
    draw([
      [50, 100],
      [150, 100],
    ]);
    expect(onErase).toHaveBeenCalledWith(['a']);
  });

  // 같은 획 위를 계속 문질러도 통보는 한 번이면 된다.
  it('reports each erased stroke only once per gesture', () => {
    const onErase = vi.fn();
    render(<SlideInkLayer tool="eraser" strokes={[stroke('a')]} onErase={onErase} />);
    draw([
      [10, 100],
      [60, 100],
      [120, 100],
    ]);
    expect(onErase).toHaveBeenCalledOnce();
  });

  it('never commits a stroke while erasing', () => {
    const onStrokeEnd = vi.fn();
    render(
      <SlideInkLayer tool="eraser" strokes={[stroke('a')]} onStrokeEnd={onStrokeEnd} />
    );
    draw([
      [10, 100],
      [120, 100],
    ]);
    expect(onStrokeEnd).not.toHaveBeenCalled();
  });

  // 도구가 없으면 아래 슬라이드의 "클릭하면 다음 장" 이 살아 있어야 한다.
  it('lets pointer events through when no drawing tool is held', () => {
    const onStrokeEnd = vi.fn();
    render(<SlideInkLayer tool="arrow" onStrokeEnd={onStrokeEnd} />);
    expect(layer()).toHaveClass('pointer-events-none');
    expect(layer().dataset.active).toBe('off');
    draw([
      [10, 10],
      [50, 50],
    ]);
    expect(onStrokeEnd).not.toHaveBeenCalled();
  });

  it('stays inert in read-only mode even with a pen selected', () => {
    const onStrokeEnd = vi.fn();
    render(<SlideInkLayer tool="pen" readOnly onStrokeEnd={onStrokeEnd} />);
    expect(layer()).toHaveClass('pointer-events-none');
    draw([
      [10, 10],
      [50, 50],
    ]);
    expect(onStrokeEnd).not.toHaveBeenCalled();
  });

  it('renders nothing when ink is hidden', () => {
    render(<SlideInkLayer strokes={[stroke('a')]} visible={false} />);
    expect(screen.queryByTestId('slide-ink-layer')).not.toBeInTheDocument();
  });

  // 스타일러스로 그리는 도중 손바닥이 닿아도 획이 갈라지면 안 된다.
  it('ignores a second pointer while a stroke is in flight', () => {
    const onStrokeEnd = vi.fn();
    render(<SlideInkLayer tool="pen" onStrokeEnd={onStrokeEnd} />);
    const node = layer();
    fireEvent.pointerDown(node, {pointerId: 1, clientX: 10, clientY: 10});
    fireEvent.pointerDown(node, {pointerId: 2, clientX: 500, clientY: 500});
    fireEvent.pointerMove(node, {pointerId: 2, clientX: 600, clientY: 500});
    fireEvent.pointerUp(node, {pointerId: 2, clientX: 600, clientY: 500});
    expect(onStrokeEnd).not.toHaveBeenCalled();

    fireEvent.pointerMove(node, {pointerId: 1, clientX: 80, clientY: 10});
    fireEvent.pointerUp(node, {pointerId: 1, clientX: 80, clientY: 10});
    expect(onStrokeEnd).toHaveBeenCalledOnce();
    expect(onStrokeEnd.mock.calls[0][0].points).toEqual([
      {x: 10, y: 10},
      {x: 80, y: 10},
    ]);
  });

  it('drops an interrupted stroke on pointer cancel', () => {
    const onStrokeEnd = vi.fn();
    render(<SlideInkLayer tool="pen" onStrokeEnd={onStrokeEnd} />);
    const node = layer();
    fireEvent.pointerDown(node, {pointerId: 1, clientX: 10, clientY: 10});
    fireEvent.pointerMove(node, {pointerId: 1, clientX: 50, clientY: 10});
    fireEvent.pointerCancel(node, {pointerId: 1, clientX: 50, clientY: 10});
    // 취소도 커밋으로 본다 — 이미 그려진 획을 없애면 사용자가 놀란다.
    expect(onStrokeEnd).toHaveBeenCalledOnce();
    expect(live().getAttribute('d')).toBe('');
  });
});
