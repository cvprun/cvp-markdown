import {X} from 'lucide-react';

import {Button} from '@/ui/button';
import {type WikiDirectiveRenderer} from '@/components/MarkdownView';
import SlideInkLayer from '@/components/slides/SlideInkLayer';
import SlideView from '@/components/slides/SlideView';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {cn} from '@/ui/cn';
import type {DeckInk, SlideSource} from '@/types/slides';

const THUMB_WIDTH = 240;
const THUMB_HEIGHT = 135;
const THUMB_SCALE = THUMB_WIDTH / 960;

interface SlideOverviewProps {
  slides: SlideSource[];
  current: number;
  existingTitles?: ReadonlySet<string>;
  resolveImageSrc?: (src: string) => string;
  directiveRenderers?: Record<string, WikiDirectiveRenderer>;
  /** 축소판에도 얹을 잉크. 어느 슬라이드에 필기했는지 한눈에 보인다. */
  ink?: DeckInk;
  onSelect: (index: number) => void;
  onClose: () => void;
}

/** 전체 슬라이드를 축소판 그리드로 보여주는 오버뷰. 클릭하면 해당 슬라이드로 이동. */
export default function SlideOverview({
  slides,
  current,
  existingTitles,
  resolveImageSrc,
  directiveRenderers,
  ink,
  onSelect,
  onClose,
}: SlideOverviewProps) {
  const {t} = useMarkdownI18n();

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-background/95 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <span className="text-sm font-medium">{t('wikiSlides.overview')}</span>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label={t('wikiSlides.exit')}
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4 overflow-y-auto p-5">
        {slides.map((slide, index) => (
          <button
            key={index}
            type="button"
            aria-label={t('wikiSlides.goToSlide', {number: index + 1})}
            aria-current={index === current}
            onClick={() => onSelect(index)}
            className={cn(
              'group relative overflow-hidden rounded-lg border bg-background transition',
              index === current
                ? 'border-primary ring-2 ring-primary'
                : 'border-border hover:border-primary/60'
            )}
            style={{width: THUMB_WIDTH, height: THUMB_HEIGHT}}
          >
            <div
              className="pointer-events-none relative origin-top-left"
              style={{width: 960, height: 540, transform: `scale(${THUMB_SCALE})`}}
            >
              <SlideView
                slide={slide}
                existingTitles={existingTitles}
                resolveImageSrc={resolveImageSrc}
                directiveRenderers={directiveRenderers}
              />
              <SlideInkLayer strokes={ink?.[index]?.strokes} readOnly />
            </div>
            <span className="absolute bottom-1 right-1.5 rounded bg-background/80 px-1 text-[10px] tabular-nums text-muted-foreground">
              {index + 1}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
