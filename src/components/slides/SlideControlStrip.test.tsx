import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';

import SlideControlStrip from '@/components/slides/SlideControlStrip';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

async function openPenMenu(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByRole('button', {name: label}));
}

describe('SlideControlStrip', () => {
  it('moves through the deck with the arrows', async () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const user = userEvent.setup();
    render(<SlideControlStrip current={2} total={5} onPrev={onPrev} onNext={onNext} />);

    await user.click(screen.getByRole('button', {name: 'wikiSlides.prev'}));
    await user.click(screen.getByRole('button', {name: 'wikiSlides.next'}));
    expect(onPrev).toHaveBeenCalledOnce();
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('disables the arrows at the ends of the deck', () => {
    const {rerender} = render(<SlideControlStrip current={0} total={5} />);
    expect(screen.getByRole('button', {name: 'wikiSlides.prev'})).toBeDisabled();

    rerender(<SlideControlStrip current={4} total={5} />);
    expect(screen.getByRole('button', {name: 'wikiSlides.next'})).toBeDisabled();
  });

  // 트리거 버튼의 이름이 곧 현재 도구다 — 막대만 보고도 무엇을 들었는지 안다.
  it('names the pen button after the tool in hand', () => {
    const {rerender} = render(<SlideControlStrip current={0} total={3} tool="arrow" />);
    expect(screen.getByRole('button', {name: 'wikiSlides.tools.arrow'})).toBeVisible();

    rerender(<SlideControlStrip current={0} total={3} tool="highlighter" />);
    expect(
      screen.getByRole('button', {name: 'wikiSlides.tools.highlighter'})
    ).toBeVisible();
  });

  it('offers every tool in the pen menu', async () => {
    const onToolChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SlideControlStrip
        current={0}
        total={3}
        tool="arrow"
        onToolChange={onToolChange}
      />
    );

    await openPenMenu(user, 'wikiSlides.tools.arrow');
    for (const label of [
      'wikiSlides.tools.arrow',
      'wikiSlides.tools.pen',
      'wikiSlides.tools.highlighter',
      'wikiSlides.tools.eraser',
      'wikiSlides.tools.laser',
    ]) {
      expect(
        screen.getByRole('menuitemcheckbox', {name: new RegExp(label)})
      ).toBeVisible();
    }

    await user.click(
      screen.getByRole('menuitemcheckbox', {name: /wikiSlides.tools.pen/})
    );
    expect(onToolChange).toHaveBeenCalledWith('pen');
  });

  // 팔레트·굵기는 잉크를 남기는 도구에서만 의미가 있다.
  it('shows the palette only while an ink tool is held', async () => {
    const user = userEvent.setup();
    const {rerender} = render(
      <SlideControlStrip current={0} total={3} tool="eraser" />
    );
    await openPenMenu(user, 'wikiSlides.tools.eraser');
    expect(screen.queryByText('wikiSlides.ink.color')).not.toBeInTheDocument();
    await user.keyboard('{Escape}');

    rerender(<SlideControlStrip current={0} total={3} tool="pen" />);
    await openPenMenu(user, 'wikiSlides.tools.pen');
    expect(screen.getByText('wikiSlides.ink.color')).toBeVisible();
    expect(screen.getByText('wikiSlides.ink.width')).toBeVisible();
  });

  it('picks an ink color from the palette', async () => {
    const onColorChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SlideControlStrip
        current={0}
        total={3}
        tool="pen"
        color="#ef4444"
        onColorChange={onColorChange}
      />
    );

    await openPenMenu(user, 'wikiSlides.tools.pen');
    const red = screen.getByRole('button', {name: 'wikiSlides.ink.colors.red'});
    expect(red).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', {name: 'wikiSlides.ink.colors.blue'}));
    expect(onColorChange).toHaveBeenCalledWith('#3b82f6');
  });

  // 형광펜은 펜보다 훨씬 두꺼운 단계를 쓴다 — 같은 3단이라도 값이 다르다.
  it('offers the width steps that belong to the current tool', async () => {
    const onWidthChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SlideControlStrip
        current={0}
        total={3}
        tool="highlighter"
        width={20}
        onWidthChange={onWidthChange}
      />
    );

    await openPenMenu(user, 'wikiSlides.tools.highlighter');
    await user.click(
      screen.getByRole('menuitemradio', {name: 'wikiSlides.ink.widthThick'})
    );
    expect(onWidthChange).toHaveBeenCalledWith(32);
  });

  it('erases the slide and undoes the last stroke', async () => {
    const onClearSlide = vi.fn();
    const onUndo = vi.fn();
    const user = userEvent.setup();
    render(
      <SlideControlStrip
        current={0}
        total={3}
        tool="pen"
        hasInk
        canUndo
        onClearSlide={onClearSlide}
        onUndo={onUndo}
      />
    );

    await openPenMenu(user, 'wikiSlides.tools.pen');
    await user.click(screen.getByRole('menuitem', {name: /wikiSlides.ink.clearSlide/}));
    expect(onClearSlide).toHaveBeenCalledOnce();

    await openPenMenu(user, 'wikiSlides.tools.pen');
    await user.click(screen.getByRole('menuitem', {name: /wikiSlides.ink.undo/}));
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('greys out erase and undo when there is nothing to act on', async () => {
    const user = userEvent.setup();
    render(<SlideControlStrip current={0} total={3} tool="pen" />);

    await openPenMenu(user, 'wikiSlides.tools.pen');
    expect(
      screen.getByRole('menuitem', {name: /wikiSlides.ink.clearSlide/})
    ).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', {name: /wikiSlides.ink.undo/})).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  it('toggles ink visibility', async () => {
    const onInkVisibleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SlideControlStrip
        current={0}
        total={3}
        tool="pen"
        inkVisible
        onInkVisibleChange={onInkVisibleChange}
      />
    );

    await openPenMenu(user, 'wikiSlides.tools.pen');
    await user.click(
      screen.getByRole('menuitemcheckbox', {name: /wikiSlides.ink.toggle/})
    );
    expect(onInkVisibleChange).toHaveBeenCalledWith(false);
  });

  it('toggles the magnifier', async () => {
    const onMagnifierToggle = vi.fn();
    const user = userEvent.setup();
    const {rerender} = render(
      <SlideControlStrip current={0} total={3} onMagnifierToggle={onMagnifierToggle} />
    );

    const button = screen.getByRole('button', {name: 'wikiSlides.screen.magnifier'});
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    expect(onMagnifierToggle).toHaveBeenCalledOnce();

    rerender(<SlideControlStrip current={0} total={3} magnifier />);
    expect(
      screen.getByRole('button', {name: 'wikiSlides.screen.magnifier'})
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('blanks the screen from the more menu', async () => {
    const onBlankChange = vi.fn();
    const user = userEvent.setup();
    render(<SlideControlStrip current={0} total={3} onBlankChange={onBlankChange} />);

    await user.click(screen.getByRole('button', {name: 'wikiSlides.menu.more'}));
    await user.click(
      screen.getByRole('menuitemcheckbox', {name: /wikiSlides.screen.black/})
    );
    expect(onBlankChange).toHaveBeenCalledWith('black');
  });

  it('lifts an active blank from the same menu item', async () => {
    const onBlankChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SlideControlStrip
        current={0}
        total={3}
        blank="white"
        onBlankChange={onBlankChange}
      />
    );

    await user.click(screen.getByRole('button', {name: 'wikiSlides.menu.more'}));
    const item = screen.getByRole('menuitemcheckbox', {
      name: /wikiSlides.screen.white/,
    });
    expect(item).toHaveAttribute('aria-checked', 'true');
    await user.click(item);
    expect(onBlankChange).toHaveBeenCalledWith(null);
  });

  it('switches the arrow (cursor) option', async () => {
    const onCursorModeChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SlideControlStrip
        current={0}
        total={3}
        cursorMode="auto"
        onCursorModeChange={onCursorModeChange}
      />
    );

    await user.click(screen.getByRole('button', {name: 'wikiSlides.menu.more'}));
    await user.click(
      screen.getByRole('menuitemradio', {name: 'wikiSlides.screen.cursorHidden'})
    );
    expect(onCursorModeChange).toHaveBeenCalledWith('hidden');
  });

  it('opens the overview', async () => {
    const onOverview = vi.fn();
    const user = userEvent.setup();
    render(<SlideControlStrip current={0} total={3} onOverview={onOverview} />);
    await user.click(screen.getByRole('button', {name: 'wikiSlides.overview'}));
    expect(onOverview).toHaveBeenCalledOnce();
  });
});
