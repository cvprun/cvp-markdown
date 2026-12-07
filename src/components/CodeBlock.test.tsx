import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import CodeBlock from '@/components/CodeBlock';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({t: (key: string) => key}),
}));

describe('CodeBlock', () => {
  it('renders code with language tag', () => {
    render(<CodeBlock code="const a = 1;" lang="ts" />);
    expect(screen.getByText('ts')).toBeInTheDocument();
    expect(screen.getByText('const')).toBeInTheDocument();
  });

  it('falls back to "text" label when lang is empty', () => {
    render(<CodeBlock code="plain" />);
    expect(screen.getByText('text')).toBeInTheDocument();
  });

  it('copies code to clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {clipboard: {writeText}});

    render(<CodeBlock code="copy me" lang="text" />);
    fireEvent.click(screen.getByRole('button', {name: 'wikiView.copy'}));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('copy me');
    });
    expect(screen.getByText('wikiView.copied')).toBeInTheDocument();
  });
});
