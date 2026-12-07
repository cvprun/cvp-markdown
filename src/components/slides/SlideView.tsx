import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import MarkdownView, {type WikiDirectiveRenderer} from '@/components/MarkdownView';
import {SLIDE_COLUMN_SEPARATOR} from '@/lib/markdown';
import {cn} from '@/ui/cn';
import type {SlideSource} from '@/types/slides';

/** 넘침 시 콘텐츠를 이 배율까지만 줄인다. 이하로는 잘림(경고 없음). */
const MIN_FIT_SCALE = 0.5;

interface SlideViewProps {
  slide: SlideSource;
  existingTitles?: ReadonlySet<string>;
  resolveImageSrc?: (src: string) => string;
  onWikiLinkClick?: (target: string) => void;
  directiveRenderers?: Record<string, WikiDirectiveRenderer>;
}

/** 배경 문자열이 이미지 경로면 이미지로, 아니면 색상/그라디언트로 해석한다. */
function backgroundStyle(
  background: string | undefined,
  resolveImageSrc?: (src: string) => string
): CSSProperties | undefined {
  if (!background) {
    return undefined;
  }
  const isImage =
    /^(https?:\/\/|\/|\.\/|\.\.\/)/.test(background) ||
    /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(background);
  if (isImage) {
    const src = resolveImageSrc ? resolveImageSrc(background) : background;
    return {
      backgroundImage: `url("${src}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  return {background};
}

/** two-cols 슬라이드 본문을 `::right::` 기준으로 좌/우로 나눈다. */
function splitColumns(content: string): [string, string] {
  const lines = content.split('\n');
  const index = lines.findIndex(line => line.trim() === SLIDE_COLUMN_SEPARATOR);
  if (index === -1) {
    return [content, ''];
  }
  return [
    lines.slice(0, index).join('\n').trim(),
    lines
      .slice(index + 1)
      .join('\n')
      .trim(),
  ];
}

interface SlideAutoFitProps {
  /** 세로 정렬 — 콘텐츠를 상단에 붙일지 가운데에 둘지. */
  align: 'top' | 'center';
  /** 사용 가능 영역 안쪽 여백(콘텐츠에 적용). */
  padding?: string;
  /** false 면 축소하지 않고 넘치면 잘린다(프론트매터 `fit: false`). */
  enabled: boolean;
  children: ReactNode;
}

/**
 * 콘텐츠가 캔버스를 넘칠 때만 `transform: scale` 로 줄여 항상 다 보이게 한다.
 *
 * 자연 높이(스케일 무관한 scrollHeight)를 재서 `사용가능높이 / 자연높이` 배율을
 * 적용하고, 넘치지 않으면 배율 1로 아무 변화가 없다. `MIN_FIT_SCALE` 아래로는
 * 줄이지 않으므로 극단적으로 긴 슬라이드는 그 지점부터 잘린다.
 */
function SlideAutoFit({align, padding, enabled, children}: SlideAutoFitProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  // 측정→setState 는 ResizeObserver 콜백 안에서만 한다(effect 본문 직접 setState 회피).
  // observe 시 초기 콜백이 즉시 오므로 첫 배율도 여기서 잡힌다.
  useLayoutEffect(() => {
    if (!enabled) {
      return;
    }
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) {
      return;
    }
    const observer = new ResizeObserver(() => {
      const available = outer.clientHeight;
      const natural = inner.scrollHeight;
      if (!available || !natural) {
        return;
      }
      setScale(Math.max(MIN_FIT_SCALE, Math.min(1, available / natural)));
    });
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [enabled]);

  const centered = align === 'center';
  const appliedScale = enabled ? scale : 1;
  return (
    <div
      ref={outerRef}
      data-autofit={enabled ? 'on' : 'off'}
      className="relative h-full w-full overflow-hidden"
    >
      <div
        ref={innerRef}
        className={cn('absolute inset-x-0', padding)}
        style={{
          top: centered ? '50%' : 0,
          transform: `${centered ? 'translateY(-50%) ' : ''}scale(${appliedScale})`,
          transformOrigin: centered ? 'center center' : 'top center',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * 발표용 단일 슬라이드 렌더러. `slide.config.layout` 에 따라 서로 다른 구도로
 * MarkdownView 를 배치한다. 960×540 캔버스(SlideScaler)를 가득 채우고, 콘텐츠가
 * 넘치면 SlideAutoFit 이 축소해 잘림을 막는다(`fit: false` 로 해제 가능).
 */
export default function SlideView({
  slide,
  existingTitles,
  resolveImageSrc,
  onWikiLinkClick,
  directiveRenderers,
}: SlideViewProps) {
  const {config} = slide;
  const fit = config.fit !== false;

  const md = (content: string) => (
    <MarkdownView
      markdown={content}
      existingTitles={existingTitles}
      resolveImageSrc={resolveImageSrc}
      onWikiLinkClick={onWikiLinkClick}
      directiveRenderers={directiveRenderers}
    />
  );

  const explicitBackground = backgroundStyle(config.background, resolveImageSrc);
  const useAccent =
    !explicitBackground &&
    (config.layout === 'cover' ||
      config.layout === 'section' ||
      config.layout === 'end');

  const root = (children: ReactNode, extra?: string) => (
    <div
      className={cn(
        'relative h-full w-full overflow-hidden bg-background text-foreground',
        useAccent && 'slide-accent',
        extra,
        config.class
      )}
      style={explicitBackground}
      data-layout={config.layout}
    >
      {children}
    </div>
  );

  switch (config.layout) {
    case 'cover':
    case 'end':
    case 'section':
      return root(
        <SlideAutoFit enabled={fit} align="center" padding="px-20 py-16">
          <div className="slide-accent-bar mb-6 h-1.5 w-16 rounded-full" />
          <div className="slide-content slide-content--hero">{md(slide.content)}</div>
        </SlideAutoFit>
      );

    case 'center':
      return root(
        <SlideAutoFit enabled={fit} align="center" padding="px-20 py-14">
          <div className="slide-content mx-auto max-w-3xl text-center">
            {md(slide.content)}
          </div>
        </SlideAutoFit>
      );

    case 'quote':
      return root(
        <SlideAutoFit enabled={fit} align="center" padding="px-24 py-16">
          <div className="slide-content slide-content--quote mx-auto max-w-4xl text-center">
            {md(slide.content)}
          </div>
        </SlideAutoFit>
      );

    case 'two-cols': {
      const [left, right] = splitColumns(slide.content);
      return root(
        <SlideAutoFit enabled={fit} align="center" padding="px-16 py-12">
          <div className="grid w-full grid-cols-2 gap-10">
            <div className="slide-content">{md(left)}</div>
            <div className="slide-content">{md(right)}</div>
          </div>
        </SlideAutoFit>
      );
    }

    case 'image-right':
    case 'image-left': {
      const imageStyle = config.image
        ? backgroundStyle(config.image, resolveImageSrc)
        : undefined;
      const imagePanel = (
        <div
          className="h-full w-full bg-muted bg-cover bg-center"
          style={imageStyle}
          aria-hidden="true"
        />
      );
      const textPanel = (
        <SlideAutoFit enabled={fit} align="center" padding="px-14 py-12">
          <div className="slide-content">{md(slide.content)}</div>
        </SlideAutoFit>
      );
      const imageFirst = config.layout === 'image-left';
      return root(
        <div className="grid h-full w-full grid-cols-2">
          {imageFirst ? imagePanel : textPanel}
          {imageFirst ? textPanel : imagePanel}
        </div>
      );
    }

    default:
      return root(
        <SlideAutoFit enabled={fit} align="top" padding="px-16 py-12">
          <div className="slide-content">{md(slide.content)}</div>
        </SlideAutoFit>
      );
  }
}
