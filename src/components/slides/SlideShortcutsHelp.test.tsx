import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';

import SlideShortcutsHelp from '@/components/slides/SlideShortcutsHelp';
import {SLIDESHOW_SHORTCUTS} from '@/constants/slideshow';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('SlideShortcutsHelp', () => {
  it('renders nothing while closed', () => {
    render(<SlideShortcutsHelp />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists every section from the shortcut table', () => {
    render(<SlideShortcutsHelp open />);
    for (const group of SLIDESHOW_SHORTCUTS) {
      expect(screen.getByText(group.titleKey)).toBeVisible();
    }
  });

  // 도움말이 디스패처와 다른 글자를 말하면 아무도 눈치채지 못한 채 틀린다.
  it('shows the keys the constants declare', () => {
    render(<SlideShortcutsHelp open />);
    const tools = SLIDESHOW_SHORTCUTS.find(group => group.section === 'tools')!;
    const pen = tools.rows.find(row => row.labelKey === 'wikiSlides.tools.pen')!;
    for (const key of pen.keys) {
      expect(screen.getByText(key)).toBeVisible();
    }
  });

  it('closes on Escape', async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<SlideShortcutsHelp open onOpenChange={onOpenChange} />);
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
