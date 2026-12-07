import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';

import SlidePresenterView from '@/components/slides/SlidePresenterView';
import type {SlideSource} from '@/types/slides';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key} ${Object.values(opts).join('/')}` : key,
    i18n: {language: 'ko'},
  }),
}));

function slide(content: string, notes?: string): SlideSource {
  return {config: {layout: 'default', raw: {}}, content, notes};
}

const SLIDES = [slide('# A', '첫 장 노트'), slide('# B'), slide('# C')];

describe('SlidePresenterView', () => {
  it('shows the current slide, the next one, and the counter', () => {
    render(<SlidePresenterView slides={SLIDES} current={0} />);
    expect(screen.getByRole('heading', {name: 'A'})).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'B'})).toBeInTheDocument();
    expect(screen.getByText('wikiSlides.counter 1/3')).toBeInTheDocument();
  });

  it('renders the presenter notes of the current slide', () => {
    render(<SlidePresenterView slides={SLIDES} current={0} />);
    expect(screen.getByText('첫 장 노트')).toBeInTheDocument();
  });

  it('says so when a slide carries no notes', () => {
    render(<SlidePresenterView slides={SLIDES} current={1} />);
    expect(screen.getByText('wikiSlides.presenter.noNotes')).toBeInTheDocument();
  });

  it('marks the end of the deck instead of showing a next slide', () => {
    render(<SlidePresenterView slides={SLIDES} current={2} />);
    expect(screen.getByText('wikiSlides.presenter.atEnd')).toBeInTheDocument();
  });

  it('formats the elapsed time as minutes and seconds', () => {
    const {rerender} = render(
      <SlidePresenterView slides={SLIDES} current={0} elapsedMs={154_000} />
    );
    expect(screen.getByText('2:34')).toBeInTheDocument();

    // 한 시간을 넘기면 시간 자리가 붙는다.
    rerender(<SlidePresenterView slides={SLIDES} current={0} elapsedMs={3_725_000} />);
    expect(screen.getByText('1:02:05')).toBeInTheDocument();
  });

  it('shows the wall clock through the user formatter', () => {
    const formatClock = vi.fn((_date: Date) => '14:05');
    render(
      <SlidePresenterView slides={SLIDES} current={0} formatClock={formatClock} />
    );
    expect(screen.getByText('14:05')).toBeInTheDocument();
    expect(formatClock.mock.calls[0][0]).toBeInstanceOf(Date);
  });

  it('drives the timer from the buttons', async () => {
    const onTimerToggle = vi.fn();
    const onTimerReset = vi.fn();
    const user = userEvent.setup();
    render(
      <SlidePresenterView
        slides={SLIDES}
        current={0}
        onTimerToggle={onTimerToggle}
        onTimerReset={onTimerReset}
      />
    );

    await user.click(screen.getByRole('button', {name: /wikiSlides.presenter.start/}));
    expect(onTimerToggle).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', {name: /wikiSlides.presenter.reset/}));
    expect(onTimerReset).toHaveBeenCalledOnce();
  });

  it('names the timer button after what pressing it will do', () => {
    const {rerender} = render(
      <SlidePresenterView slides={SLIDES} current={0} timerRunning />
    );
    expect(
      screen.getByRole('button', {name: /wikiSlides.presenter.pause/})
    ).toBeVisible();

    rerender(<SlidePresenterView slides={SLIDES} current={0} />);
    expect(
      screen.getByRole('button', {name: /wikiSlides.presenter.start/})
    ).toBeVisible();
  });

  it('moves the deck from the presenter window', async () => {
    const onNext = vi.fn();
    const onPrev = vi.fn();
    const user = userEvent.setup();
    render(
      <SlidePresenterView slides={SLIDES} current={1} onNext={onNext} onPrev={onPrev} />
    );

    await user.click(screen.getByRole('button', {name: /wikiSlides.next/}));
    await user.click(screen.getByRole('button', {name: /wikiSlides.prev/}));
    expect(onNext).toHaveBeenCalledOnce();
    expect(onPrev).toHaveBeenCalledOnce();
  });

  it('disables the moves that lead off the deck', () => {
    render(<SlidePresenterView slides={SLIDES} current={0} />);
    expect(screen.getByRole('button', {name: /wikiSlides.prev/})).toBeDisabled();
  });

  // 발표자도 자기가 그린 것을 봐야 다음 말을 이어 갈 수 있다.
  it('shows the ink drawn on the current slide', () => {
    render(
      <SlidePresenterView
        slides={SLIDES}
        current={0}
        strokes={[
          {
            id: 'a',
            tool: 'pen',
            color: '#ef4444',
            width: 4,
            points: [
              {x: 0, y: 0},
              {x: 50, y: 50},
            ],
          },
        ]}
      />
    );
    // 아이콘도 path 를 그리므로 잉크 레이어 안으로 좁혀 센다. 현재 슬라이드가
    // 첫 번째, 다음 슬라이드가 두 번째다.
    const layers = screen.getAllByTestId('slide-ink-layer');
    expect(layers[0].querySelectorAll('path[d]:not([d=""])')).toHaveLength(1);
    expect(layers[1].querySelectorAll('path[d]:not([d=""])')).toHaveLength(0);
  });

  it('closes on request', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<SlidePresenterView slides={SLIDES} current={0} onClose={onClose} />);
    await user.click(screen.getByRole('button', {name: /wikiSlides.exit/}));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('survives an empty deck', () => {
    render(<SlidePresenterView slides={[]} current={0} />);
    expect(screen.getByText('wikiSlides.empty')).toBeInTheDocument();
  });
});
