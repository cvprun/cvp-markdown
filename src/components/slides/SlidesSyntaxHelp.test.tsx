import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import SlidesSyntaxHelp from '@/components/slides/SlidesSyntaxHelp';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('SlidesSyntaxHelp', () => {
  it('reveals the syntax reference when the help button is clicked', () => {
    render(<SlidesSyntaxHelp />);
    expect(screen.queryByText('wikiSlides.helpTitle')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('wikiSlides.help'));

    expect(screen.getByText('wikiSlides.helpTitle')).toBeInTheDocument();
    expect(screen.getByText('two-cols')).toBeInTheDocument();
    expect(screen.getByText('slide-left')).toBeInTheDocument();
  });

  // 노트 문법을 아무도 알려 주지 않으면 발표자 보기가 늘 비어 있다.
  it('documents the presenter-note comment syntax', () => {
    render(<SlidesSyntaxHelp />);
    fireEvent.click(screen.getByLabelText('wikiSlides.help'));
    expect(screen.getByText('wikiSlides.helpNotes')).toBeInTheDocument();
  });
});
