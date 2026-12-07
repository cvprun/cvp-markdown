import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import SlideOverview from '@/components/slides/SlideOverview';
import type {SlideConfig, SlideSource} from '@/types/slides';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key} ${opts.number}` : key,
  }),
}));

function makeSlide(config: Partial<SlideConfig>, content: string): SlideSource {
  return {config: {layout: 'default', raw: {}, ...config}, content};
}

const SLIDES = [
  makeSlide({layout: 'cover'}, '# One'),
  makeSlide({layout: 'default'}, '# Two'),
  makeSlide({layout: 'section'}, '# Three'),
];

describe('SlideOverview', () => {
  it('renders a thumbnail for every slide', () => {
    render(
      <SlideOverview slides={SLIDES} current={0} onSelect={vi.fn()} onClose={vi.fn()} />
    );
    expect(screen.getByLabelText('wikiSlides.goToSlide 1')).toBeInTheDocument();
    expect(screen.getByLabelText('wikiSlides.goToSlide 2')).toBeInTheDocument();
    expect(screen.getByLabelText('wikiSlides.goToSlide 3')).toBeInTheDocument();
  });

  it('marks the current slide with aria-current', () => {
    render(
      <SlideOverview slides={SLIDES} current={1} onSelect={vi.fn()} onClose={vi.fn()} />
    );
    expect(screen.getByLabelText('wikiSlides.goToSlide 2')).toHaveAttribute(
      'aria-current',
      'true'
    );
  });

  it('calls onSelect with the clicked slide index', () => {
    const onSelect = vi.fn();
    render(
      <SlideOverview
        slides={SLIDES}
        current={0}
        onSelect={onSelect}
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByLabelText('wikiSlides.goToSlide 3'));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('calls onClose from the close button', () => {
    const onClose = vi.fn();
    render(
      <SlideOverview slides={SLIDES} current={0} onSelect={vi.fn()} onClose={onClose} />
    );
    fireEvent.click(screen.getByLabelText('wikiSlides.exit'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  // 어느 슬라이드에 필기했는지 축소판만 보고도 알 수 있어야 한다.
  it('paints kept ink onto the thumbnails it belongs to', () => {
    render(
      <SlideOverview
        slides={SLIDES}
        current={0}
        ink={{
          1: {
            hash: 'bbbbbbbb',
            strokes: [
              {
                id: 'a',
                tool: 'pen',
                color: '#ef4444',
                width: 4,
                points: [
                  {x: 0, y: 0},
                  {x: 80, y: 80},
                ],
              },
            ],
          },
        }}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const layers = screen.getAllByTestId('slide-ink-layer');
    expect(layers[0].querySelectorAll('path[d]:not([d=""])')).toHaveLength(0);
    expect(layers[1].querySelectorAll('path[d]:not([d=""])')).toHaveLength(1);
  });
});
