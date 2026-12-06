import { Trade, Stock } from '../types';

export interface AIAnalysisResult {
  analysis: string;
  flags: string;
}

/**
 * Analyzes a trade using the server-side proxy endpoint (/api/ai/analyze-trade)
 * so Gemini API keys never ship in the client bundle, with a local rule-based fallback.
 */
export async function analyzeTrade(
  trade: Partial<Trade>,
  stock: Stock
): Promise<AIAnalysisResult> {
  const payload = {
    ticker: stock.ticker,
    name: stock.name,
    price: stock.price,
    action: trade.action || 'BUY',
    quantity: trade.quantity || 0,
    total_value: trade.total_value || 0,
  };

  try {
    const res = await fetch('/api/ai/analyze-trade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data: AIAnalysisResult = await res.json();
      if (data.analysis) {
        return {
          analysis: data.analysis,
          flags: data.flags || 'None',
        };
      }
    }
  } catch {
    // Backend unavailable; fall back to local rule-based guidance.
  }

  return getRuleBasedAnalysis(trade, stock);
}

function getRuleBasedAnalysis(trade: Partial<Trade>, stock: Stock): AIAnalysisResult {
  const total = trade.total_value || 0;
  if (total > 50000) {
    return {
      analysis: `Allocating ₹${total.toLocaleString('en-IN')} to a single position concentrates risk. Consider splitting entries across sectors.`,
      flags: 'High Capital Allocation',
    };
  }

  if (trade.action === 'BUY') {
    return {
      analysis: `Entered ${stock.ticker} at ₹${stock.price.toFixed(2)}. Define your stop-loss and exit thesis before price moves.`,
      flags: 'None',
    };
  }

  return {
    analysis: `Closed ${stock.ticker} at ₹${stock.price.toFixed(2)}. Compare the outcome against your original entry thesis.`,
    flags: 'None',
  };
}
