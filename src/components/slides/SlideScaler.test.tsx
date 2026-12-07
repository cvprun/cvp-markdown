import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

import SlideScaler from '@/components/slides/SlideScaler';

// 컨테이너를 논리 캔버스와 1:1 로 두어 맞춤 배율이 정확히 1 이 되게 한다.
beforeAll(() => {
  Element.prototype.getBoundingClientRect = vi.fn(
    () =>
      ({
        left: 0,
        top: 0,
        width: 960,
        height: 540,
        right: 960,
        bottom: 540,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect
  );
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
});

const canvas = () => screen.getByTestId('slide-canvas');

describe('SlideScaler', () => {
  it('fits the canvas to the container without zoom', () => {
    render(
      <SlideScaler>
        <div>slide</div>
      </SlideScaler>
    );
    expect(canvas().style.transform).toBe('translate(0px, 0px) scale(1)');
  });

  it('multiplies the fit scale by the zoom level', () => {
    render(
      <SlideScaler zoom={2}>
        <div>slide</div>
      </SlideScaler>
    );
    expect(canvas().style.transform).toBe('translate(0px, 0px) scale(2)');
  });

  it('shifts the canvas so the origin lands at the center', () => {
    render(
      <SlideScaler zoom={2} origin={{x: 700, y: 400}}>
        <div>slide</div>
      </SlideScaler>
    );
    // 2배에서 중심은 [240,720]×[135,405] 안으로 갇힌다 → (700, 400).
    // 이동량 = (480-700)*2 = -440, (270-400)*2 = -260
    expect(canvas().style.transform).toBe('translate(-440px, -260px) scale(2)');
  });

  // 중심을 가두지 않으면 확대 상태에서 슬라이드 밖의 빈 공간이 드러난다.
  it('clamps the origin so the slide never shows its edge', () => {
    render(
      <SlideScaler zoom={2} origin={{x: 0, y: 0}}>
        <div>slide</div>
      </SlideScaler>
    );
    // 2배의 최소 중심은 (240, 135) — 이동량은 (480-240)*2 = 480, (270-135)*2 = 270
    expect(canvas().style.transform).toBe('translate(480px, 270px) scale(2)');
  });

  it('ignores the origin entirely at zoom 1', () => {
    render(
      <SlideScaler origin={{x: 100, y: 100}}>
        <div>slide</div>
      </SlideScaler>
    );
    expect(canvas().style.transform).toBe('translate(0px, 0px) scale(1)');
  });

  it('reports drag distance in logical units', () => {
    const onPan = vi.fn();
    render(
      <SlideScaler zoom={2} pannable onPan={onPan}>
        <div>slide</div>
      </SlideScaler>
    );
    const node = screen.getByTestId('slide-scaler');
    fireEvent.pointerDown(node, {pointerId: 1, clientX: 100, clientY: 100});
    fireEvent.pointerMove(node, {pointerId: 1, clientX: 140, clientY: 120});
    // 화면에서 40px 끌었고 배율이 2배이므로 논리 거리는 20.
    expect(onPan).toHaveBeenCalledWith({x: 20, y: 10});
  });

  it('does not pan while the slide is not zoomed', () => {
    const onPan = vi.fn();
    render(
      <SlideScaler pannable onPan={onPan}>
        <div>slide</div>
      </SlideScaler>
    );
    const node = screen.getByTestId('slide-scaler');
    fireEvent.pointerDown(node, {pointerId: 1, clientX: 100, clientY: 100});
    fireEvent.pointerMove(node, {pointerId: 1, clientX: 200, clientY: 200});
    expect(onPan).not.toHaveBeenCalled();
  });

  it('stops panning once the pointer is released', () => {
    const onPan = vi.fn();
    render(
      <SlideScaler zoom={2} pannable onPan={onPan}>
        <div>slide</div>
      </SlideScaler>
    );
    const node = screen.getByTestId('slide-scaler');
    fireEvent.pointerDown(node, {pointerId: 1, clientX: 100, clientY: 100});
    fireEvent.pointerUp(node, {pointerId: 1, clientX: 100, clientY: 100});
    fireEvent.pointerMove(node, {pointerId: 1, clientX: 300, clientY: 300});
    expect(onPan).not.toHaveBeenCalled();
  });
});
