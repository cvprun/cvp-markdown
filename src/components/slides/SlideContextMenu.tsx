import {type ReactNode} from 'react';

import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@/ui/context-menu';
import {
  INK_PALETTE,
  SLIDESHOW_KEYS,
  SLIDESHOW_TOOLS,
  isInkTool,
  keyLabel,
  type SlideshowLabelKey,
} from '@/constants/slideshow';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import type {SlideCursorMode, SlideshowTool} from '@/types/slides';

interface SlideContextMenuProps {
  current: number;
  total: number;
  tool?: SlideshowTool;
  onToolChange?: (tool: SlideshowTool) => void;
  color?: string;
  onColorChange?: (color: string) => void;
  inkVisible?: boolean;
  onInkVisibleChange?: (visible: boolean) => void;
  hasInk?: boolean;
  onClearSlide?: () => void;
  cursorMode?: SlideCursorMode;
  onCursorModeChange?: (mode: SlideCursorMode) => void;
  blank?: 'black' | 'white' | null;
  onBlankChange?: (blank: 'black' | 'white' | null) => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** 방금 전에 보던 슬라이드로 돌아간다. 돌아갈 곳이 없으면 undefined. */
  onLastViewed?: () => void;
  onOverview?: () => void;
  onMagnifier?: () => void;
  onPresenter?: () => void;
  onHelp?: () => void;
  onExit?: () => void;
  children: ReactNode;
}

/**
 * 발표 화면 우클릭 메뉴 — PowerPoint 슬라이드 쇼의 메뉴 구조를 그대로 옮겼다.
 *
 * 단축키 표기는 전부 `constants/slideshow` 에서 나온다. 메뉴와 도움말과 실제
 * 디스패처가 서로 다른 글자를 말하는 상태를 만들지 않기 위해서다.
 */
export default function SlideContextMenu({
  current,
  total,
  tool = 'arrow',
  onToolChange,
  color,
  onColorChange,
  inkVisible = true,
  onInkVisibleChange,
  hasInk = false,
  onClearSlide,
  cursorMode = 'auto',
  onCursorModeChange,
  blank = null,
  onBlankChange,
  onPrev,
  onNext,
  onLastViewed,
  onOverview,
  onMagnifier,
  onPresenter,
  onHelp,
  onExit,
  children,
}: SlideContextMenuProps) {
  const {t} = useMarkdownI18n();

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-64">
        <ContextMenuItem disabled={current >= total - 1} onSelect={() => onNext?.()}>
          {t('wikiSlides.next')}
          <ContextMenuShortcut>→</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={current <= 0} onSelect={() => onPrev?.()}>
          {t('wikiSlides.prev')}
          <ContextMenuShortcut>←</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!onLastViewed} onSelect={() => onLastViewed?.()}>
          {t('wikiSlides.menu.lastViewed')}
          <ContextMenuShortcut>Backspace</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onOverview?.()}>
          {t('wikiSlides.overview')}
          <ContextMenuShortcut>{keyLabel(SLIDESHOW_KEYS.overview)}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onMagnifier?.()}>
          {t('wikiSlides.screen.magnifier')}
          <ContextMenuShortcut>
            {keyLabel(SLIDESHOW_KEYS.magnifier)}
          </ContextMenuShortcut>
        </ContextMenuItem>

        <ContextMenuSeparator />
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            {t('wikiSlides.menu.pointerOptions')}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent className="w-56">
            {SLIDESHOW_TOOLS.map(def => (
              <ContextMenuCheckboxItem
                key={def.tool}
                checked={def.tool === tool}
                onCheckedChange={() => onToolChange?.(def.tool)}
              >
                {t(def.labelKey as SlideshowLabelKey)}
                <ContextMenuShortcut>{keyLabel(def.key)}</ContextMenuShortcut>
              </ContextMenuCheckboxItem>
            ))}

            <ContextMenuSeparator />
            <ContextMenuSub>
              <ContextMenuSubTrigger disabled={!isInkTool(tool)}>
                {t('wikiSlides.ink.color')}
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-44">
                {INK_PALETTE.map(swatch => (
                  <ContextMenuCheckboxItem
                    key={swatch.name}
                    checked={swatch.value === color}
                    onCheckedChange={() => onColorChange?.(swatch.value)}
                  >
                    <span
                      aria-hidden="true"
                      style={{backgroundColor: swatch.value}}
                      className="mr-2 h-3 w-3 rounded-full border border-border"
                    />
                    {t(swatch.labelKey as SlideshowLabelKey)}
                  </ContextMenuCheckboxItem>
                ))}
              </ContextMenuSubContent>
            </ContextMenuSub>

            <ContextMenuItem disabled={!hasInk} onSelect={() => onClearSlide?.()}>
              {t('wikiSlides.ink.clearSlide')}
              <ContextMenuShortcut>
                {keyLabel(SLIDESHOW_KEYS.clearSlideInk)}
              </ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuCheckboxItem
              checked={inkVisible}
              onCheckedChange={checked => onInkVisibleChange?.(checked)}
            >
              {t('wikiSlides.ink.toggle')}
              <ContextMenuShortcut>
                {keyLabel(SLIDESHOW_KEYS.toggleInk)}
              </ContextMenuShortcut>
            </ContextMenuCheckboxItem>

            <ContextMenuSeparator />
            <ContextMenuLabel>{t('wikiSlides.screen.cursor')}</ContextMenuLabel>
            <ContextMenuRadioGroup
              value={cursorMode}
              onValueChange={value => onCursorModeChange?.(value as SlideCursorMode)}
            >
              <ContextMenuRadioItem value="auto">
                {t('wikiSlides.screen.cursorAuto')}
              </ContextMenuRadioItem>
              <ContextMenuRadioItem value="visible">
                {t('wikiSlides.screen.cursorVisible')}
              </ContextMenuRadioItem>
              <ContextMenuRadioItem value="hidden">
                {t('wikiSlides.screen.cursorHidden')}
              </ContextMenuRadioItem>
            </ContextMenuRadioGroup>
          </ContextMenuSubContent>
        </ContextMenuSub>

        <ContextMenuSub>
          <ContextMenuSubTrigger>{t('wikiSlides.menu.screen')}</ContextMenuSubTrigger>
          <ContextMenuSubContent className="w-56">
            <ContextMenuCheckboxItem
              checked={blank === 'black'}
              onCheckedChange={checked => onBlankChange?.(checked ? 'black' : null)}
            >
              {t('wikiSlides.screen.black')}
              <ContextMenuShortcut>
                {keyLabel(SLIDESHOW_KEYS.blankBlack)}
              </ContextMenuShortcut>
            </ContextMenuCheckboxItem>
            <ContextMenuCheckboxItem
              checked={blank === 'white'}
              onCheckedChange={checked => onBlankChange?.(checked ? 'white' : null)}
            >
              {t('wikiSlides.screen.white')}
              <ContextMenuShortcut>
                {keyLabel(SLIDESHOW_KEYS.blankWhite)}
              </ContextMenuShortcut>
            </ContextMenuCheckboxItem>
            <ContextMenuItem disabled={!onPresenter} onSelect={() => onPresenter?.()}>
              {t('wikiSlides.presenter.open')}
              <ContextMenuShortcut>
                {keyLabel(SLIDESHOW_KEYS.presenter)}
              </ContextMenuShortcut>
            </ContextMenuItem>
          </ContextMenuSubContent>
        </ContextMenuSub>

        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => onHelp?.()}>
          {t('wikiSlides.shortcuts.help')}
          <ContextMenuShortcut>{keyLabel(SLIDESHOW_KEYS.help)}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onExit?.()}>
          {t('wikiSlides.exit')}
          <ContextMenuShortcut>Esc</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
