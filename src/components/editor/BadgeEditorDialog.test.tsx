import {fireEvent, render, screen} from '@testing-library/react';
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
});
