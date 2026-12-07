import {fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';

import SlideContextMenu from '@/components/slides/SlideContextMenu';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

function renderMenu(props: Record<string, unknown> = {}) {
  return render(
    <SlideContextMenu current={2} total={5} {...props}>
      <div data-testid="stage">slide</div>
    </SlideContextMenu>
  );
}

/**
 * Radix 는 서브메뉴가 열리면 부모 메뉴에 `pointer-events: none` 을 건다.
 * userEvent 의 기본 검사는 그것을 "클릭할 수 없는 요소" 로 보고 거절하므로
 * 검사를 끈다 (`ToolSidebar.test` 선례).
 */
function setupUser() {
  return userEvent.setup({pointerEventsCheck: 0});
}

/**
 * 서브메뉴 **안쪽** 항목은 `fireEvent.click` 으로 고른다. jsdom 에서
 * `user.click` 은 Radix 의 SubContent 항목에 대해 선택을 성립시키지 못한다
 * (포인터 시퀀스가 하이라이트 단계를 지나지 못한 채 끝난다).
 */
function selectSubmenuItem(name: RegExp) {
  fireEvent.click(screen.getByRole('menuitemcheckbox', {name}));
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.pointer({target: screen.getByTestId('stage'), keys: '[MouseRight]'});
}

describe('SlideContextMenu', () => {
  it('stays closed until the stage is right-clicked', async () => {
    const user = setupUser();
    renderMenu();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await openMenu(user);
    expect(screen.getByRole('menu')).toBeVisible();
  });

  it('moves through the deck', async () => {
    const onNext = vi.fn();
    const user = setupUser();
    renderMenu({onNext});
    await openMenu(user);
    await user.click(screen.getByRole('menuitem', {name: /wikiSlides.next/}));
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('disables the moves that lead off the deck', async () => {
    const user = setupUser();
    renderMenu({current: 0});
    await openMenu(user);
    expect(screen.getByRole('menuitem', {name: /wikiSlides.prev/})).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  // 돌아갈 곳이 없으면 "마지막으로 본 슬라이드" 는 눌러 봐야 소용이 없다.
  it('disables last-viewed until there is somewhere to go back to', async () => {
    const user = setupUser();
    const {rerender} = renderMenu();
    await openMenu(user);
    expect(
      screen.getByRole('menuitem', {name: /wikiSlides.menu.lastViewed/})
    ).toHaveAttribute('aria-disabled', 'true');

    const onLastViewed = vi.fn();
    rerender(
      <SlideContextMenu current={2} total={5} onLastViewed={onLastViewed}>
        <div data-testid="stage">slide</div>
      </SlideContextMenu>
    );
    await user.click(
      screen.getByRole('menuitem', {name: /wikiSlides.menu.lastViewed/})
    );
    expect(onLastViewed).toHaveBeenCalledOnce();
  });

  it('picks a tool from the pointer options submenu', async () => {
    const onToolChange = vi.fn();
    const user = setupUser();
    renderMenu({onToolChange});
    await openMenu(user);
    await user.click(
      screen.getByRole('menuitem', {name: 'wikiSlides.menu.pointerOptions'})
    );
    selectSubmenuItem(/wikiSlides.tools.highlighter/);
    expect(onToolChange).toHaveBeenCalledWith('highlighter');
  });

  it('locks the color submenu when the tool leaves no ink', async () => {
    const user = setupUser();
    renderMenu({tool: 'eraser'});
    await openMenu(user);
    await user.click(
      screen.getByRole('menuitem', {name: 'wikiSlides.menu.pointerOptions'})
    );
    expect(
      screen.getByRole('menuitem', {name: 'wikiSlides.ink.color'})
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('blanks the screen from the screen submenu', async () => {
    const onBlankChange = vi.fn();
    const user = setupUser();
    renderMenu({onBlankChange});
    await openMenu(user);
    await user.click(screen.getByRole('menuitem', {name: 'wikiSlides.menu.screen'}));
    selectSubmenuItem(/wikiSlides.screen.black/);
    expect(onBlankChange).toHaveBeenCalledWith('black');
  });

  it('opens the shortcut help and exits the presentation', async () => {
    const onHelp = vi.fn();
    const onExit = vi.fn();
    const user = setupUser();
    renderMenu({onHelp, onExit});

    await openMenu(user);
    await user.click(screen.getByRole('menuitem', {name: /wikiSlides.shortcuts.help/}));
    expect(onHelp).toHaveBeenCalledOnce();

    await openMenu(user);
    await user.click(screen.getByRole('menuitem', {name: /wikiSlides.exit/}));
    expect(onExit).toHaveBeenCalledOnce();
  });

  // 메뉴가 광고하는 글자는 상수 표에서 나와야 한다.
  it('labels the overview item with the shortcut the dispatcher listens for', async () => {
    const user = setupUser();
    renderMenu();
    await openMenu(user);
    expect(
      screen.getByRole('menuitem', {name: /wikiSlides.overview/})
    ).toHaveTextContent('O');
  });
});
