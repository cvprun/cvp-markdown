import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import DiagramEditorDialog from '@/components/editor/DiagramEditorDialog';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('DiagramEditorDialog', () => {
  it('renders source input and preview when open', () => {
    render(<DiagramEditorDialog open source={'graph TD\n  A[Hi] --> B'} />);
    expect(screen.getByText('diagramEditor.title')).toBeInTheDocument();
    expect(screen.getByText('Hi')).toBeInTheDocument();
  });

  it('propagates source changes', () => {
    const onSourceChange = vi.fn();
    render(<DiagramEditorDialog open source="" onSourceChange={onSourceChange} />);
    fireEvent.change(screen.getByLabelText('diagramEditor.inputLabel'), {
      target: {value: 'graph TD'},
    });
    expect(onSourceChange).toHaveBeenCalledWith('graph TD');
  });

  it('loads templates', () => {
    const onSourceChange = vi.fn();
    render(<DiagramEditorDialog open source="" onSourceChange={onSourceChange} />);
    fireEvent.click(
      screen.getByRole('button', {name: 'diagramEditor.templateFlowchart'})
    );
    expect(onSourceChange).toHaveBeenCalledWith(expect.stringContaining('graph TD'));
  });

  it('disables insert for empty source and calls onInsert otherwise', () => {
    const onInsert = vi.fn();
    const {rerender} = render(<DiagramEditorDialog open source="  " />);
    expect(screen.getByRole('button', {name: 'diagramEditor.insert'})).toBeDisabled();

    rerender(<DiagramEditorDialog open source="graph TD" onInsert={onInsert} />);
    fireEvent.click(screen.getByRole('button', {name: 'diagramEditor.insert'}));
    expect(onInsert).toHaveBeenCalled();
  });
});
