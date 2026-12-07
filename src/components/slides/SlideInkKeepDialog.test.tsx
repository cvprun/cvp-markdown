import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';

import SlideInkKeepDialog from '@/components/slides/SlideInkKeepDialog';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('SlideInkKeepDialog', () => {
  it('stays out of the way while closed', () => {
    render(<SlideInkKeepDialog />);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('asks whether to keep the ink', () => {
    render(<SlideInkKeepDialog open />);
    expect(screen.getByText('wikiSlides.ink.keepTitle')).toBeVisible();
    expect(screen.getByText('wikiSlides.ink.keepBody')).toBeVisible();
  });

  it('offers keep, discard, and cancel', async () => {
    const onKeep = vi.fn();
    const onDiscard = vi.fn();
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(
      <SlideInkKeepDialog
        open
        onKeep={onKeep}
        onDiscard={onDiscard}
        onCancel={onCancel}
      />
    );

    await user.click(screen.getByRole('button', {name: 'wikiSlides.ink.keep'}));
    expect(onKeep).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', {name: 'wikiSlides.ink.discard'}));
    expect(onDiscard).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', {name: 'common.cancel'}));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  // 저장 중에 다시 누르면 같은 잉크가 두 번 올라간다.
  it('locks the buttons while saving', () => {
    render(<SlideInkKeepDialog open saving />);
    expect(screen.getByRole('button', {name: /wikiSlides.ink.keep/})).toBeDisabled();
    expect(screen.getByRole('button', {name: 'wikiSlides.ink.discard'})).toBeDisabled();
    expect(screen.getByRole('button', {name: 'common.cancel'})).toBeDisabled();
  });

  // 실패를 알리지 않고 닫으면 필기가 조용히 사라진다.
  it('shows why the save failed and stays open', () => {
    render(<SlideInkKeepDialog open error="저장 실패" />);
    expect(screen.getByText('저장 실패')).toBeVisible();
    expect(screen.getByRole('alertdialog')).toBeVisible();
  });

  it('treats Escape as cancel', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<SlideInkKeepDialog open onCancel={onCancel} />);
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('ignores Escape while a save is in flight', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<SlideInkKeepDialog open saving onCancel={onCancel} />);
    await user.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
  });
});
