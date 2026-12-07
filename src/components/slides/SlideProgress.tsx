import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';

interface SlideProgressProps {
  /** 0-based 현재 슬라이드 인덱스. */
  current: number;
  /** 전체 슬라이드 수. */
  total: number;
}

/** 발표 화면 하단의 진행 바 + 페이지 카운터. 클릭은 아래 슬라이드로 통과시킨다. */
export default function SlideProgress({current, total}: SlideProgressProps) {
  const {t} = useMarkdownI18n();
  const percent = total <= 0 ? 0 : ((current + 1) / total) * 100;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-3 px-5 pb-3">
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
          style={{width: `${percent}%`}}
        />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground">
        {t('wikiSlides.counter', {current: current + 1, total})}
      </span>
    </div>
  );
}
