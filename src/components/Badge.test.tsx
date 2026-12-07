import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import Badge from '@/components/Badge';

describe('Badge', () => {
  it('renders label and message', () => {
    render(<Badge label="build" message="passing" color="green" />);
    expect(screen.getByText('build')).toBeInTheDocument();
    expect(screen.getByText('passing')).toBeInTheDocument();
  });

  it('omits the label segment when label is empty', () => {
    render(<Badge message="v1.0" />);
    expect(screen.getByText('v1.0')).toBeInTheDocument();
    expect(document.querySelectorAll('span span')).toHaveLength(1);
  });

  it('applies named colors and falls back to blue', () => {
    const {rerender} = render(<Badge message="m" color="red" />);
    expect(screen.getByText('m')).toHaveStyle({backgroundColor: '#dc2626'});

    rerender(<Badge message="m" color="not-a-color" />);
    expect(screen.getByText('m')).toHaveStyle({backgroundColor: '#3b82f6'});
  });

  it('accepts hex colors directly', () => {
    render(<Badge message="hex" color="#123456" />);
    expect(screen.getByText('hex')).toHaveStyle({backgroundColor: '#123456'});
  });
});
