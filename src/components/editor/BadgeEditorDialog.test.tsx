import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';

import BadgeEditorDialog from '@/components/editor/BadgeEditorDialog';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('BadgeEditorDialog', () => {
  it('renders inputs and preview when open', () => {
    render(<BadgeEditorDialog open label="build" message="passing" color="green" />);
    expect(screen.getByText('badgeEditor.title')).toBeInTheDocument();
    expect(screen.getByText('passing')).toBeInTheDocument();
  });

  it('propagates label and message changes', () => {
    const onLabelChange = vi.fn();
    const onMessageChange = vi.fn();
    render(
      <BadgeEditorDialog
        open
        onLabelChange={onLabelChange}
        onMessageChange={onMessageChange}
      />
    );
    fireEvent.change(screen.getByLabelText('badgeEditor.labelLabel'), {
      target: {value: 'ci'},
    });
    fireEvent.change(screen.getByLabelText('badgeEditor.messageLabel'), {
      target: {value: 'ok'},
    });
    expect(onLabelChange).toHaveBeenCalledWith('ci');
    expect(onMessageChange).toHaveBeenCalledWith('ok');
  });

  it('disables insert without a message', () => {
    render(<BadgeEditorDialog open message="" />);
    expect(screen.getByRole('button', {name: 'badgeEditor.insert'})).toBeDisabled();
  });

  it('calls onInsert', () => {
    const onInsert = vi.fn();
    render(<BadgeEditorDialog open message="ok" onInsert={onInsert} />);
    fireEvent.click(screen.getByRole('button', {name: 'badgeEditor.insert'}));
    expect(onInsert).toHaveBeenCalled();
  });

  // 대화상자 안에서 연 선택 목록은 대화상자 위의 층이다. Escape 는 맨 위 층만 닫는다. 선택 목록과 대화상자가
  // 열린 층을 따로 세면(dismissable-layer 가 두 벌 설치되면) 둘 다 자기가 맨 위라고 보아 대화상자까지 닫힌다
  // (src/dependencies.test.ts).
  it('closes only the color list on Escape', async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<BadgeEditorDialog open onOpenChange={onOpenChange} />);

    await user.click(screen.getByRole('combobox'));
    await screen.findByRole('listbox');
    await user.keyboard('{Escape}');

    expect(onOpenChange).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  });
});
