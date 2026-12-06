import React from 'react';
import { Link, useLocation } from 'react-router';
import { ArrowLeft, TrendingUp } from 'lucide-react';

const NotFound: React.FC = () => {
  const location = useLocation();

  return (
    <div className="lab-page">
      <header className="lab-page-header">
        <div>
          <p className="metric-label font-mono">Error 404</p>
          <h1 className="lab-page-title mt-1">Page not found</h1>
          <p className="lab-page-subtitle">
            No trading desk view exists at{' '}
            <span className="font-mono text-main">{location.pathname}</span>
          </p>
        </div>
      </header>

      <div className="lab-surface p-6 sm:p-8 max-w-xl">
        <p className="text-sm text-secondary leading-relaxed">
          The link may be outdated or mistyped. Return to your practice portfolio or open the NSE watchlist to place an order.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/" className="btn-primary">
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to portfolio</span>
          </Link>
          <Link to="/trade" className="btn-secondary">
            <TrendingUp className="w-4 h-4 text-muted" strokeWidth={1.5} />
            <span>Open NSE watchlist</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
