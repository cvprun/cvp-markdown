import {
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutGrid,
  MonitorPlay,
  MoreHorizontal,
  Search,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';

import Hint from '@/ui/Hint';
import {Button} from '@/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/ui/dropdown-menu';
import {
  INK_PALETTE,
  INK_WIDTHS,
  SLIDESHOW_KEYS,
  SLIDESHOW_TOOLS,
  SLIDESHOW_TOOL_MAP,
  isInkTool,
  keyLabel,
  type SlideshowLabelKey,
} from '@/constants/slideshow';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {cn} from '@/ui/cn';
import type {SlideCursorMode, SlideshowTool} from '@/types/slides';

interface SlideControlStripProps {
  current: number;
  total: number;
  tool?: SlideshowTool;
  onToolChange?: (tool: SlideshowTool) => void;
  /** 현재 잉크 도구의 색. 잉크 도구가 아니면 팔레트를 보여 주지 않는다. */
  color?: string;
  onColorChange?: (color: string) => void;
  width?: number;
  onWidthChange?: (width: number) => void;
  inkVisible?: boolean;
  onInkVisibleChange?: (visible: boolean) => void;
  /** 이 슬라이드에 지울 잉크가 있는가. */
  hasInk?: boolean;
  onClearSlide?: () => void;
  canUndo?: boolean;
  onUndo?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onOverview?: () => void;
  /** 돋보기(확대 영역 고르기) 모드가 켜져 있는가. */
  magnifier?: boolean;
  onMagnifierToggle?: () => void;
  /** 화면 가림 상태 — null 이면 가리지 않은 것이다. */
  blank?: 'black' | 'white' | null;
  onBlankChange?: (blank: 'black' | 'white' | null) => void;
  cursorMode?: SlideCursorMode;
  onCursorModeChange?: (mode: SlideCursorMode) => void;
  /** 발표자 보기 창이 열려 있는가. */
  presenterOpen?: boolean;
  onPresenterToggle?: () => void;
  className?: string;
}

/** 굵기 3단의 이름. 순서는 `INK_WIDTHS` 의 배열 순서와 같다. */
const WIDTH_LABEL_KEYS = [
  'wikiSlides.ink.widthThin',
  'wikiSlides.ink.widthMedium',
  'wikiSlides.ink.widthThick',
];

/**
 * 발표 화면 좌하단의 반투명 컨트롤 막대 (PowerPoint 슬라이드 쇼의 그것).
 *
 * 잉크 조작은 전부 펜 메뉴 하나로 접는다 — 도구 5종·색·굵기·실행 취소·모두
 * 지우기·잉크 표시가 막대에 전부 나와 있으면 슬라이드를 가린다.
 */
export default function SlideControlStrip({
  current,
  total,
  tool = 'arrow',
  onToolChange,
  color = '#ef4444',
  onColorChange,
  width = 4,
  onWidthChange,
  inkVisible = true,
  onInkVisibleChange,
  hasInk = false,
  onClearSlide,
  canUndo = false,
  onUndo,
  onPrev,
  onNext,
  onOverview,
  magnifier = false,
  onMagnifierToggle,
  blank = null,
  onBlankChange,
  cursorMode = 'auto',
  onCursorModeChange,
  presenterOpen = false,
  onPresenterToggle,
  className,
}: SlideControlStripProps) {
  const {t} = useMarkdownI18n();
  const activeTool = SLIDESHOW_TOOL_MAP[tool];
  const ToolIcon = activeTool.icon;
  const inkTool = isInkTool(tool);
  const widths = inkTool ? INK_WIDTHS[tool] : INK_WIDTHS.pen;

  return (
    <div
      className={cn(
        'absolute bottom-8 left-5 z-10 flex items-center gap-0.5 rounded-full border border-border/60 bg-background/80 px-1.5 py-1 shadow-sm backdrop-blur',
        className
      )}
    >
      <Hint label={t('wikiSlides.prev')}>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full"
          aria-label={t('wikiSlides.prev')}
          onClick={onPrev}
          disabled={current <= 0}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </Hint>
      <Hint label={t('wikiSlides.next')}>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full"
          aria-label={t('wikiSlides.next')}
          onClick={onNext}
          disabled={current >= total - 1}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </Hint>

      <DropdownMenu>
        {/* Hint 는 트리거 바깥에 둔다 — 안에 넣으면 Slot 이 ref 를 잃어 메뉴가 열리지 않는다. */}
        <Hint label={t(activeTool.labelKey as SlideshowLabelKey)}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                'h-8 w-8 rounded-full',
                tool !== 'arrow' && 'bg-accent text-accent-foreground'
              )}
              aria-label={t(activeTool.labelKey as SlideshowLabelKey)}
            >
              <ToolIcon className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
        </Hint>
        <DropdownMenuContent side="top" align="start" className="w-60">
          {SLIDESHOW_TOOLS.map(def => {
            const Icon = def.icon;
            return (
              <DropdownMenuCheckboxItem
                key={def.tool}
                checked={def.tool === tool}
                onCheckedChange={() => onToolChange?.(def.tool)}
              >
                <Icon className="mr-2 h-4 w-4" />
                {t(def.labelKey as SlideshowLabelKey)}
                <DropdownMenuShortcut>{keyLabel(def.key)}</DropdownMenuShortcut>
              </DropdownMenuCheckboxItem>
            );
          })}

          {inkTool && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{t('wikiSlides.ink.color')}</DropdownMenuLabel>
              <div className="grid grid-cols-5 gap-1 px-2 pb-1">
                {INK_PALETTE.map(swatch => (
                  <button
                    key={swatch.name}
                    type="button"
                    aria-label={t(swatch.labelKey as SlideshowLabelKey)}
                    aria-pressed={swatch.value === color}
                    onClick={() => onColorChange?.(swatch.value)}
                    style={{backgroundColor: swatch.value}}
                    className={cn(
                      'h-6 w-full rounded border transition',
                      swatch.value === color
                        ? 'border-foreground ring-2 ring-ring'
                        : 'border-border/60 hover:border-foreground/40'
                    )}
                  />
                ))}
              </div>

              <DropdownMenuLabel>{t('wikiSlides.ink.width')}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={String(width)}
                onValueChange={value => onWidthChange?.(Number(value))}
              >
                {widths.map((value, index) => (
                  <DropdownMenuRadioItem key={value} value={String(value)}>
                    {t(WIDTH_LABEL_KEYS[index] as SlideshowLabelKey)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!canUndo} onSelect={() => onUndo?.()}>
            <Undo2 className="mr-2 h-4 w-4" />
            {t('wikiSlides.ink.undo')}
            <DropdownMenuShortcut>{keyLabel(SLIDESHOW_KEYS.undo)}</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!hasInk} onSelect={() => onClearSlide?.()}>
            <Trash2 className="mr-2 h-4 w-4" />
            {t('wikiSlides.ink.clearSlide')}
            <DropdownMenuShortcut>
              {keyLabel(SLIDESHOW_KEYS.clearSlideInk)}
            </DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuCheckboxItem
            checked={inkVisible}
            onCheckedChange={checked => onInkVisibleChange?.(checked)}
          >
            <Eye className="mr-2 h-4 w-4" />
            {t('wikiSlides.ink.toggle')}
            <DropdownMenuShortcut>
              {keyLabel(SLIDESHOW_KEYS.toggleInk)}
            </DropdownMenuShortcut>
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Hint label={t('wikiSlides.overview')}>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full"
          aria-label={t('wikiSlides.overview')}
          onClick={onOverview}
        >
          <LayoutGrid className="h-4 w-4" />
        </Button>
      </Hint>

      <Hint label={t('wikiSlides.screen.magnifier')}>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'h-8 w-8 rounded-full',
            magnifier && 'bg-accent text-accent-foreground'
          )}
          aria-label={t('wikiSlides.screen.magnifier')}
          aria-pressed={magnifier}
          onClick={onMagnifierToggle}
        >
          <Search className="h-4 w-4" />
        </Button>
      </Hint>

      <Hint label={t('wikiSlides.presenter.open')}>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'h-8 w-8 rounded-full',
            presenterOpen && 'bg-accent text-accent-foreground'
          )}
          aria-label={t('wikiSlides.presenter.open')}
          aria-pressed={presenterOpen}
          onClick={onPresenterToggle}
        >
          <MonitorPlay className="h-4 w-4" />
        </Button>
      </Hint>

      <DropdownMenu>
        <Hint label={t('wikiSlides.menu.more')}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full"
              aria-label={t('wikiSlides.menu.more')}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
        </Hint>
        <DropdownMenuContent side="top" align="start" className="w-60">
          <DropdownMenuCheckboxItem
            checked={blank === 'black'}
            onCheckedChange={checked => onBlankChange?.(checked ? 'black' : null)}
          >
            <Square className="mr-2 h-4 w-4 fill-foreground" />
            {t('wikiSlides.screen.black')}
            <DropdownMenuShortcut>
              {keyLabel(SLIDESHOW_KEYS.blankBlack)}
            </DropdownMenuShortcut>
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={blank === 'white'}
            onCheckedChange={checked => onBlankChange?.(checked ? 'white' : null)}
          >
            <Square className="mr-2 h-4 w-4" />
            {t('wikiSlides.screen.white')}
            <DropdownMenuShortcut>
              {keyLabel(SLIDESHOW_KEYS.blankWhite)}
            </DropdownMenuShortcut>
          </DropdownMenuCheckboxItem>

          <DropdownMenuSeparator />
          <DropdownMenuLabel>{t('wikiSlides.screen.cursor')}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={cursorMode}
            onValueChange={value => onCursorModeChange?.(value as SlideCursorMode)}
          >
            <DropdownMenuRadioItem value="auto">
              {t('wikiSlides.screen.cursorAuto')}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="visible">
              {t('wikiSlides.screen.cursorVisible')}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="hidden">
              {t('wikiSlides.screen.cursorHidden')}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
