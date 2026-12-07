import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import SlideProgress from '@/components/slides/SlideProgress';

vi.mock('@/i18n/useMarkdownI18n', () => ({
  useMarkdownI18n: () => ({
    t: (_key: string, opts?: Record<string, unknown>) =>
      opts ? `${opts.current}/${opts.total}` : _key,
  }),
}));

describe('SlideProgress', () => {
  it('renders a 1-based counter', () => {
    render(<SlideProgress current={1} total={4} />);
    expect(screen.getByText('2/4')).toBeInTheDocument();
  });

  it('sets the bar width from progress through the deck', () => {
    const {container} = render(<SlideProgress current={1} total={4} />);
    const bar = container.querySelector('[style*="width"]') as HTMLElement | null;
    expect(bar?.style.width).toBe('50%');
  });

  it('is empty-safe with zero total', () => {
    const {container} = render(<SlideProgress current={0} total={0} />);
    const bar = container.querySelector('[style*="width"]') as HTMLElement | null;
    expect(bar?.style.width).toBe('0%');
  });
});
