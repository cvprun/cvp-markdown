import {useEffect, useState} from 'react';

import {ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X} from 'lucide-react';

import MarkdownView, {type WikiDirectiveRenderer} from '@/components/MarkdownView';
import SlideInkLayer from '@/components/slides/SlideInkLayer';
import SlideView from '@/components/slides/SlideView';
import {SLIDE_HEIGHT, SLIDE_WIDTH} from '@/constants/slideshow';
import {defaultFormatClock} from '@/lib/clock';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import type {InkStroke, SlideSource} from '@/types/slides';

interface SlidePresenterViewProps {
  slides: SlideSource[];
  current: number;
  /** 현재 슬라이드의 잉크 — 발표자도 자기가 그린 것을 봐야 한다. */
  strokes?: readonly InkStroke[];
  existingTitles?: ReadonlySet<string>;
  resolveImageSrc?: (src: string) => string;
  directiveRenderers?: Record<string, WikiDirectiveRenderer>;
  elapsedMs?: number;
  timerRunning?: boolean;
  onTimerToggle?: () => void;
  onTimerReset?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose?: () => void;
  /** 벽시계 글자. 주지 않으면 `defaultFormatClock`(브라우저 언어의 시 · 분)이다. */
  formatClock?: (date: Date) => string;
}

/** 경과 시간을 `MM:SS` 또는 `H:MM:SS` 로. 발표 길이는 초 단위가 의미 있다. */
function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const seconds = String(total % 60).padStart(2, '0');
  const minutes =
    total >= 3600
      ? String(Math.floor(total / 60) % 60).padStart(2, '0')
      : String(Math.floor(total / 60));
  return total >= 3600
    ? `${Math.floor(total / 3600)}:${minutes}:${seconds}`
    : `${minutes}:${seconds}`;
}

/** 슬라이드 하나를 정해진 폭에 맞춰 축소해 보여 준다. */
function SlideThumb({
  slide,
  width,
  strokes,
  existingTitles,
  resolveImageSrc,
  directiveRenderers,
}: {
  slide: SlideSource;
  width: number;
  strokes?: readonly InkStroke[];
  existingTitles?: ReadonlySet<string>;
  resolveImageSrc?: (src: string) => string;
  directiveRenderers?: Record<string, WikiDirectiveRenderer>;
}) {
  const scale = width / SLIDE_WIDTH;
  return (
    <div
      className="overflow-hidden rounded-lg border border-border bg-background"
      style={{width, height: SLIDE_HEIGHT * scale}}
    >
      <div
        className="relative origin-top-left"
        style={{width: SLIDE_WIDTH, height: SLIDE_HEIGHT, transform: `scale(${scale})`}}
      >
        <SlideView
          slide={slide}
          existingTitles={existingTitles}
          resolveImageSrc={resolveImageSrc}
          directiveRenderers={directiveRenderers}
        />
        <SlideInkLayer strokes={strokes} readOnly />
      </div>
    </div>
  );
}

/**
 * 발표자 보기 — 별도 창에 표시되는 화면. 현재·다음 슬라이드, 발표자 노트, 경과
 * 시간, 현재 시각을 함께 보여 준다.
 *
 * **이 컴포넌트 안에서는 Radix 오버레이(Hint·Popover·DropdownMenu)를 쓰지
 * 않는다.** 팝업 창에 포털로 렌더되지만 Radix 의 포털은 본창의 `document.body`
 * 를 찾아가므로, 말풍선과 메뉴가 엉뚱한 창에 나타난다. 버튼은 전부 보이는 글자로
 * 이름을 가진다.
 */
export default function SlidePresenterView({
  slides,
  current,
  strokes,
  existingTitles,
  resolveImageSrc,
  directiveRenderers,
  elapsedMs = 0,
  timerRunning = false,
  onTimerToggle,
  onTimerReset,
  onPrev,
  onNext,
  onClose,
  formatClock = defaultFormatClock,
}: SlidePresenterViewProps) {
  const {t} = useMarkdownI18n();
  const [now, setNow] = useState(() => Date.now());

  // 벽시계는 1초마다 다시 읽는다. 발표자가 흘긋 보는 값이라 정확도가 중요하다.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const slide = slides[current];
  const next = slides[current + 1];
  const notes = slide?.notes;

  return (
    <div className="flex min-h-screen flex-col gap-4 bg-background p-5 text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('wikiSlides.presenter.elapsed')}
            </p>
            <p className="text-3xl font-semibold tabular-nums">
              {formatElapsed(elapsedMs)}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('wikiSlides.presenter.clock')}
            </p>
            <p className="text-xl tabular-nums">{formatClock(new Date(now))}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTimerToggle}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
          >
            {timerRunning ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            {t(
              timerRunning ? 'wikiSlides.presenter.pause' : 'wikiSlides.presenter.start'
            )}
          </button>
          <button
            type="button"
            onClick={onTimerReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
          >
            <RotateCcw className="h-4 w-4" />
            {t('wikiSlides.presenter.reset')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
          >
            <X className="h-4 w-4" />
            {t('wikiSlides.exit')}
          </button>
        </div>
      </header>

      <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="space-y-3">
          {slide ? (
            <SlideThumb
              slide={slide}
              width={560}
              strokes={strokes}
              existingTitles={existingTitles}
              resolveImageSrc={resolveImageSrc}
              directiveRenderers={directiveRenderers}
            />
          ) : (
            <p className="text-muted-foreground">{t('wikiSlides.empty')}</p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              disabled={current <= 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
              {t('wikiSlides.prev')}
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={current >= slides.length - 1}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
            >
              {t('wikiSlides.next')}
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="ml-auto text-sm tabular-nums text-muted-foreground">
              {t('wikiSlides.counter', {current: current + 1, total: slides.length})}
            </span>
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-4">
          <div className="space-y-2">
            <h2 className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('wikiSlides.presenter.next')}
            </h2>
            {next ? (
              <SlideThumb
                slide={next}
                width={280}
                existingTitles={existingTitles}
                resolveImageSrc={resolveImageSrc}
                directiveRenderers={directiveRenderers}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t('wikiSlides.presenter.atEnd')}
              </p>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <h2 className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('wikiSlides.presenter.notes')}
            </h2>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-card p-3 text-sm">
              {notes ? (
                <MarkdownView
                  markdown={notes}
                  existingTitles={existingTitles}
                  resolveImageSrc={resolveImageSrc}
                />
              ) : (
                <p className="text-muted-foreground">
                  {t('wikiSlides.presenter.noNotes')}
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
