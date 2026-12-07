import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import MarkdownTextEditor from '@/components/editor/MarkdownTextEditor';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('MarkdownTextEditor', () => {
  it('renders the value inside a textarea', () => {
    render(<MarkdownTextEditor value="# Hello" />);
    expect(screen.getByRole('textbox')).toHaveValue('# Hello');
  });

  it('propagates changes', () => {
    const onChange = vi.fn();
    render(<MarkdownTextEditor value="" onChange={onChange} />);
    fireEvent.change(screen.getByRole('textbox'), {target: {value: 'abc'}});
    expect(onChange).toHaveBeenCalledWith('abc');
  });

  it('highlights heading markers in the overlay', () => {
    render(<MarkdownTextEditor value="## Title" />);
    // 마커 토큰은 끝 공백을 포함하므로 normalize 없이 비교한다
    expect(screen.getByText('## ', {normalizer: text => text})).toBeInTheDocument();
    expect(screen.getByText('Title')).toBeInTheDocument();
  });

  it('respects readOnly', () => {
    render(<MarkdownTextEditor value="x" readOnly />);
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
  });

  it('renders line numbers in the gutter', () => {
    render(<MarkdownTextEditor value={'alpha\nbeta\ngamma'} />);
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('highlights the first line initially', () => {
    render(<MarkdownTextEditor value={'alpha\nbeta'} />);
    expect(screen.getByText('1')).toHaveClass('bg-muted');
    expect(screen.getByText('2')).not.toHaveClass('bg-muted');
  });

  it('highlights the caret line on selection change', () => {
    render(<MarkdownTextEditor value={'alpha\nbeta\ngamma'} />);
    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    // "alpha\n" 이후(두 번째 줄)로 커서를 옮긴다
    textarea.setSelectionRange(6, 6);
    fireEvent.select(textarea);
    expect(screen.getByText('2')).toHaveClass('bg-muted');
    expect(screen.getByText('1')).not.toHaveClass('bg-muted');
  });
});
