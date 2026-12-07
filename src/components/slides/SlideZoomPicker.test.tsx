import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

import SlideZoomPicker from '@/components/slides/SlideZoomPicker';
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
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

const frame = () => screen.getByTestId('slide-zoom-picker').querySelector('rect');

describe('SlideZoomPicker', () => {
  it('starts with the selection in the middle of the slide', () => {
    render(<SlideZoomPicker zoom={2} />);
    expect(frame()).toHaveAttribute('x', '240');
    expect(frame()).toHaveAttribute('y', '135');
    expect(frame()).toHaveAttribute('width', '480');
    expect(frame()).toHaveAttribute('height', '270');
  });

  it('sizes the selection from the zoom level', () => {
    render(<SlideZoomPicker zoom={4} />);
    expect(frame()).toHaveAttribute('width', '240');
    expect(frame()).toHaveAttribute('height', '135');
  });

  it('follows the pointer', () => {
    render(<SlideZoomPicker zoom={2} />);
    fireEvent.pointerMove(window, {clientX: 500, clientY: 300});
    expect(frame()).toHaveAttribute('x', '260');
    expect(frame()).toHaveAttribute('y', '165');
  });

  // 사각형이 슬라이드 밖으로 나가면 확대해 봐야 빈 공간만 커진다.
  it('keeps the selection inside the slide', () => {
    render(<SlideZoomPicker zoom={2} />);
    fireEvent.pointerMove(window, {clientX: 0, clientY: 0});
    expect(frame()).toHaveAttribute('x', '0');
    expect(frame()).toHaveAttribute('y', '0');

    fireEvent.pointerMove(window, {clientX: SLIDE_WIDTH, clientY: SLIDE_HEIGHT});
    expect(frame()).toHaveAttribute('x', '480');
    expect(frame()).toHaveAttribute('y', '270');
  });

  it('reports the clamped center when an area is picked', () => {
    const onPick = vi.fn();
    render(<SlideZoomPicker zoom={2} onPick={onPick} />);
    fireEvent.pointerDown(screen.getByTestId('slide-zoom-picker'), {
      clientX: 600,
      clientY: 520,
    });
    // x 는 범위 안이라 그대로, y 는 하한(405)에 갇힌다.
    expect(onPick).toHaveBeenCalledWith({x: 600, y: 405});
  });

  it('darkens everything but the selected area', () => {
    render(<SlideZoomPicker zoom={2} />);
    const shade = screen.getByTestId('slide-zoom-picker').querySelector('path');
    expect(shade).toHaveAttribute('fill-rule', 'evenodd');
    // 바깥 사각형 + 안쪽 구멍, 두 subpath
    expect(shade?.getAttribute('d')?.match(/M /g)).toHaveLength(2);
  });
});
