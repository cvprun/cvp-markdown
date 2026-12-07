import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';

import SlideLaserPointer from '@/components/slides/SlideLaserPointer';
import {SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';

beforeAll(() => {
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
  // rAF 를 즉시 실행해 이동 → 위치 갱신을 한 틱에서 검증한다.
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => vi.clearAllMocks());

const dot = () => screen.getByTestId('slide-laser').querySelector('g');

describe('SlideLaserPointer', () => {
  it('renders nothing while inactive', () => {
    render(<SlideLaserPointer />);
    expect(screen.queryByTestId('slide-laser')).not.toBeInTheDocument();
  });

  // 움직이기 전에 (0,0) 에 점이 찍혀 있으면 화면 구석에 붉은 얼룩이 남는다.
  it('stays hidden until the pointer first moves', () => {
    render(<SlideLaserPointer active />);
    expect(dot()).toHaveAttribute('opacity', '0');
  });

  it('follows the pointer in logical coordinates', () => {
    render(<SlideLaserPointer active />);
    fireEvent.pointerMove(window, {clientX: 300, clientY: 200});
    expect(dot()).toHaveAttribute('transform', 'translate(300 200)');
    expect(dot()).toHaveAttribute('opacity', '1');
  });

  // 한 번 그린 뒤 예약 플래그가 걸린 채로 남으면 두 번째 이동부터 멈춘다.
  it('keeps following after the first move', () => {
    render(<SlideLaserPointer active />);
    fireEvent.pointerMove(window, {clientX: 100, clientY: 100});
    fireEvent.pointerMove(window, {clientX: 700, clientY: 400});
    expect(dot()).toHaveAttribute('transform', 'translate(700 400)');
  });

  // 포인터를 삼키면 아래 슬라이드의 링크와 컨텍스트 메뉴가 동작하지 않는다.
  it('never swallows pointer events', () => {
    render(<SlideLaserPointer active />);
    expect(screen.getByTestId('slide-laser')).toHaveClass('pointer-events-none');
  });

  it('stops listening once it goes inactive', () => {
    const {rerender} = render(<SlideLaserPointer active />);
    fireEvent.pointerMove(window, {clientX: 100, clientY: 100});
    rerender(<SlideLaserPointer active={false} />);
    // 리스너가 남아 있으면 언마운트된 노드에 접근해 예외가 난다.
    expect(() =>
      fireEvent.pointerMove(window, {clientX: 400, clientY: 400})
    ).not.toThrow();
    expect(screen.queryByTestId('slide-laser')).not.toBeInTheDocument();
  });

  it('paints in the requested color', () => {
    render(<SlideLaserPointer active color="#3b82f6" />);
    const circles = screen.getByTestId('slide-laser').querySelectorAll('circle');
    expect(circles).toHaveLength(2);
    circles.forEach(circle => expect(circle).toHaveAttribute('fill', '#3b82f6'));
  });
});
