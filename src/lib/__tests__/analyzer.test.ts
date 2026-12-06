import { describe, it, expect } from 'vitest';
import { TradeAnalyzer } from '../analyzer';

describe('TradeAnalyzer', () => {
  it('flags The FOMO Peak when RSI > 75 and volume is down', () => {
    const result = new TradeAnalyzer(100, 100, 80, 'down').analyzeLoss();
    expect(result.flag).toBe('The FOMO Peak');
    expect(result.severity).toBe('critical');
  });

  it('flags The Falling Knife on price drop with rising volume', () => {
    const result = new TradeAnalyzer(100, 90, 48, 'up').analyzeLoss();
    expect(result.flag).toBe('The Falling Knife');
    expect(result.severity).toBe('critical');
  });

  it('flags Missing Stop-Loss when down more than 5%', () => {
    const result = new TradeAnalyzer(100, 92, 50, 'neutral').analyzeLoss();
    expect(result.flag).toBe('Missing Stop-Loss');
    expect(result.severity).toBe('warning');
  });

  it('computes bounded quality score', () => {
    const score = new TradeAnalyzer(100, 90, 80, 'up').getTradeQualityScore();
    expect(score).toBe(15);
    const floorScore = new TradeAnalyzer(100, 80, 90, 'down').getTradeQualityScore();
    expect(floorScore).toBeGreaterThanOrEqual(0);
  });
});
