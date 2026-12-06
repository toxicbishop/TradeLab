export type TimestampValue = Date | number | string | { toDate: () => Date } | null;

export interface Stock {
  ticker: string;
  name: string;
  price: number;
  change: number;
  trend: number[];
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL?: string;
  bio?: string;
  college?: string;
  profile_photo?: string;
  virtual_cash: number;
  createdAt: TimestampValue;
}

export interface Holding {
  ticker: string;
  quantity: number;
  avg_buy_price: number;
  current_price: number;
  pnl: number;
  pnl_pct: number;
}

export interface TradeAutopsyFlag {
  flag: string;
  severity: 'critical' | 'warning' | 'info';
  lesson: string;
  fix: string;
}

export interface Trade {
  id: string;
  portfolio_id: string;
  ticker: string;
  action: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  total_value: number;
  rsi_at_trade?: number | null;
  volume_trend?: string | null;
  ai_analysis?: string | null;
  mistake_flags?: string | null;
  mistakeFlags?: TradeAutopsyFlag[];
  executed_at: string;
}

export interface Group {
  id: string;
  name: string;
  inviteCode: string;
  virtualCorpus: number;
  createdBy: string;
  createdAt: TimestampValue;
}

export interface PriceAlert {
  id: string;
  ticker: string;
  targetPrice: number;
  condition: 'ABOVE' | 'BELOW';
  isActive: boolean;
  createdAt: TimestampValue;
}
