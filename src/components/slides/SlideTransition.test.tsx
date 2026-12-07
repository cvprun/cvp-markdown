import {render} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import SlideTransition from '@/components/slides/SlideTransition';

const media = vi.hoisted(() => ({reduced: false}));

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => media.reduced,
}));

function layers(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll('.slidetr-layer'));
}

describe('SlideTransition', () => {
  it('renders a single layer with content motion on first mount', () => {
    media.reduced = false;
    const {container} = render(
      <SlideTransition index={0} transition="slide-left">
        <div>Slide 0</div>
      </SlideTransition>
    );
    const found = layers(container);
    expect(found).toHaveLength(1);
    expect(found[0].className).toContain('slidetr-content-motion');
    expect(found[0].className).not.toMatch(/\bst-/);
  });

  it('keeps the previous slide as an exit layer and animates forward', () => {
    media.reduced = false;
    const {container, rerender} = render(
      <SlideTransition index={0} transition="slide-left">
        <div>Slide 0</div>
      </SlideTransition>
    );
    rerender(
      <SlideTransition index={1} transition="slide-left">
        <div>Slide 1</div>
      </SlideTransition>
    );
    const found = layers(container);
    expect(found).toHaveLength(2);
    const [exitLayer, enterLayer] = found;
    expect(exitLayer.textContent).toBe('Slide 0');
    expect(exitLayer.className).toContain('st-out-left');
    expect(enterLayer.textContent).toBe('Slide 1');
    expect(enterLayer.className).toContain('st-in-right');
  });

  it('reverses the animation when moving to a previous slide', () => {
    media.reduced = false;
    const {container, rerender} = render(
      <SlideTransition index={2} transition="slide-left">
        <div>Slide 2</div>
      </SlideTransition>
    );
    rerender(
      <SlideTransition index={1} transition="slide-left">
        <div>Slide 1</div>
      </SlideTransition>
    );
    const [exitLayer, enterLayer] = layers(container);
    expect(exitLayer.className).toContain('st-out-right');
    expect(enterLayer.className).toContain('st-in-left');
  });

  it('does not animate when transition is none', () => {
    media.reduced = false;
    const {container, rerender} = render(
      <SlideTransition index={0} transition="none">
        <div>Slide 0</div>
      </SlideTransition>
    );
    rerender(
      <SlideTransition index={1} transition="none">
        <div>Slide 1</div>
      </SlideTransition>
    );
    const found = layers(container);
    expect(found).toHaveLength(1);
    expect(found[0].className).not.toMatch(/\bst-/);
    expect(found[0].textContent).toBe('Slide 1');
  });

  it('skips animation when reduced motion is preferred', () => {
    media.reduced = true;
    const {container, rerender} = render(
      <SlideTransition index={0} transition="slide-left">
        <div>Slide 0</div>
      </SlideTransition>
    );
    rerender(
      <SlideTransition index={1} transition="slide-left">
        <div>Slide 1</div>
      </SlideTransition>
    );
    const found = layers(container);
    expect(found).toHaveLength(1);
    expect(found[0].className).not.toContain('slidetr-content-motion');
    expect(found[0].className).not.toMatch(/\bst-/);
  });
});
