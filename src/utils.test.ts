import { describe, it, expect } from 'vitest';
import { cn, formatCurrency, formatCompactNumber } from './utils';

describe('utils', () => {
  it('formats INR currency consistently', () => {
    expect(formatCurrency(10000)).toContain('10,000');
    expect(formatCurrency(10000)).toContain('₹');
  });

  it('formats compact numbers', () => {
    expect(formatCompactNumber(1500)).toBe('1.5K');
  });

  it('merges Tailwind classes cleanly', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });
});
