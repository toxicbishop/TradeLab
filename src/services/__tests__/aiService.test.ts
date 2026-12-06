import { describe, it, expect, vi, afterEach } from 'vitest';
import { analyzeTrade } from '../aiService';

describe('analyzeTrade', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses backend proxy response when available', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          analysis: 'Controlled entry near support.',
          flags: 'None',
        }),
      })
    );

    const res = await analyzeTrade(
      { action: 'BUY', quantity: 2, total_value: 2000 },
      { ticker: 'TCS', name: 'TCS', price: 1000, change: 1.1, trend: [990, 1000] }
    );

    expect(res.analysis).toBe('Controlled entry near support.');
    expect(res.flags).toBe('None');
  });

  it('falls back to rule-based sizing flag when backend fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    const res = await analyzeTrade(
      { action: 'BUY', quantity: 30, total_value: 60000 },
      { ticker: 'INFY', name: 'Infosys', price: 2000, change: 0.5, trend: [1990, 2000] }
    );

    expect(res.flags).toBe('High Capital Allocation');
    expect(res.analysis).toContain('60,000');
  });
});
