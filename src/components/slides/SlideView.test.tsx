import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import SlideView from '@/components/slides/SlideView';
import type {SlideConfig, SlideSource} from '@/types/slides';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

function makeSlide(config: Partial<SlideConfig>, content: string): SlideSource {
  return {config: {layout: 'default', raw: {}, ...config}, content};
}

describe('SlideView', () => {
  it('renders slide content and tags the root with the layout', () => {
    const {container} = render(
      <SlideView slide={makeSlide({layout: 'default'}, '# Hello')} />
    );
    expect(screen.getByRole('heading', {name: 'Hello'})).toBeInTheDocument();
    expect(container.querySelector('[data-layout="default"]')).not.toBeNull();
  });

  it('applies the accent background on cover/section/end layouts', () => {
    const {container} = render(
      <SlideView slide={makeSlide({layout: 'cover'}, '# Cover')} />
    );
    const root = container.querySelector('[data-layout="cover"]');
    expect(root?.classList.contains('slide-accent')).toBe(true);
  });

  it('does not apply the accent background when an explicit background is set', () => {
    const {container} = render(
      <SlideView slide={makeSlide({layout: 'cover', background: '#123456'}, '# C')} />
    );
    const root = container.querySelector('[data-layout="cover"]') as HTMLElement | null;
    expect(root?.classList.contains('slide-accent')).toBe(false);
    // jsdom 은 색상을 rgb 로 정규화한다 (#123456 → rgb(18, 52, 86))
    expect(root?.style.background).toBeTruthy();
  });

  it('splits two-cols content on the ::right:: separator', () => {
    const {container} = render(
      <SlideView
        slide={makeSlide({layout: 'two-cols'}, 'Left side\n\n::right::\n\nRight side')}
      />
    );
    expect(screen.getByText('Left side')).toBeInTheDocument();
    expect(screen.getByText('Right side')).toBeInTheDocument();
    // ::right:: 구분자 자체는 렌더되지 않는다
    expect(container.textContent).not.toContain('::right::');
  });

  it('renders an image panel from the image key on image-right layout', () => {
    const {container} = render(
      <SlideView
        slide={makeSlide({layout: 'image-right', image: '/pic.png'}, '# Body')}
      />
    );
    const panel = container.querySelector('[aria-hidden="true"]') as HTMLElement | null;
    expect(panel).not.toBeNull();
    expect(panel?.style.backgroundImage).toContain('/pic.png');
    expect(screen.getByRole('heading', {name: 'Body'})).toBeInTheDocument();
  });

  it('resolves image paths through resolveImageSrc', () => {
    const {container} = render(
      <SlideView
        slide={makeSlide({layout: 'image-left', image: 'pic.png'}, '# Body')}
        resolveImageSrc={src => `https://cdn.test/${src}`}
      />
    );
    const panel = container.querySelector('[aria-hidden="true"]') as HTMLElement | null;
    expect(panel?.style.backgroundImage).toContain('https://cdn.test/pic.png');
  });

  it('enables auto-fit by default and disables it with fit:false', () => {
    const {container: enabled} = render(
      <SlideView slide={makeSlide({layout: 'default'}, '# x')} />
    );
    expect(enabled.querySelector('[data-autofit="on"]')).not.toBeNull();

    const {container: disabled} = render(
      <SlideView slide={makeSlide({layout: 'default', fit: false}, '# x')} />
    );
    expect(disabled.querySelector('[data-autofit="off"]')).not.toBeNull();
  });

  it('appends the config class to the slide root', () => {
    const {container} = render(
      <SlideView slide={makeSlide({layout: 'center', class: 'text-rose-500'}, 'x')} />
    );
    const root = container.querySelector('[data-layout="center"]');
    expect(root?.classList.contains('text-rose-500')).toBe(true);
  });
});
