import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import MathEditorDialog from '@/components/editor/MathEditorDialog';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('MathEditorDialog', () => {
  it('renders title and live preview when open', () => {
    render(<MathEditorDialog open tex="\\alpha" />);
    expect(screen.getByText('mathEditor.title')).toBeInTheDocument();
    expect(screen.getByText('α')).toBeInTheDocument();
  });

  it('propagates tex changes', () => {
    const onTexChange = vi.fn();
    render(<MathEditorDialog open tex="" onTexChange={onTexChange} />);
    fireEvent.change(screen.getByLabelText('mathEditor.inputLabel'), {
      target: {value: 'x^2'},
    });
    expect(onTexChange).toHaveBeenCalledWith('x^2');
  });

  it('appends palette snippets', () => {
    const onTexChange = vi.fn();
    render(<MathEditorDialog open tex="a" onTexChange={onTexChange} />);
    fireEvent.click(screen.getByRole('button', {name: 'α'}));
    expect(onTexChange).toHaveBeenCalledWith('a \\alpha');
  });

  it('disables insert when tex is empty', () => {
    render(<MathEditorDialog open tex="  " />);
    expect(screen.getByRole('button', {name: 'mathEditor.insert'})).toBeDisabled();
  });

  it('calls onInsert', () => {
    const onInsert = vi.fn();
    render(<MathEditorDialog open tex="x" onInsert={onInsert} />);
    fireEvent.click(screen.getByRole('button', {name: 'mathEditor.insert'}));
    expect(onInsert).toHaveBeenCalled();
  });
});
