import React, { Suspense, lazy } from 'react';
import { Routes, Route, useLocation, Link } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import { TrendingUp, Search, Bell, Sun, Moon } from 'lucide-react';
import { formatCurrency } from './utils';

import { useTheme } from './hooks/useTheme';
import { useAuth } from './hooks/useAuth';
import { useStocks } from './hooks/useStocks';
import { usePortfolio } from './hooks/usePortfolio';
import { usePriceAlerts } from './hooks/usePriceAlerts';

import Sidebar from './components/Sidebar';
import LoginView from './components/LoginView';

const StockCard = lazy(() => import('./components/StockCard'));
const TradePanel = lazy(() => import('./components/TradePanel'));
const Leaderboard = lazy(() => import('./components/Leaderboard'));
const Portfolio = lazy(() => import('./components/Portfolio'));
const TradeHistory = lazy(() => import('./components/TradeHistory'));
const LearningCenter = lazy(() => import('./components/LearningCenter'));
const PriceAlerts = lazy(() => import('./components/PriceAlerts'));
const Settings = lazy(() => import('./components/Settings'));
const Groups = lazy(() => import('./components/Groups'));
const NotFound = lazy(() => import('./components/NotFound'));

const routeTransition = { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

const App: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  const {
    user,
    loading,
    isSigningIn,
    authMethod,
    setAuthMethod,
    phoneNumber,
    setPhoneNumber,
    verificationCode,
    setVerificationCode,
    confirmationResult,
    setConfirmationResult,
    authError,
    handleSignIn,
    handlePhoneSignIn,
    handleOTPVerify,
    logout,
  } = useAuth();

  const {
    stocks,
    selectedStock,
    setSelectedStock,
    searchQuery,
    setSearchQuery,
    isMobileSearchOpen,
    setIsMobileSearchOpen,
    filteredStocks,
    loadingStocks,
    extraMatches,
    searchingRemote,
    loadingQuoteTicker,
    selectTickerBySymbol,
  } = useStocks(Boolean(user));

  const {
    profile,
    holdings,
    trades,
    summary,
    handleTrade,
    handleUpdateProfile,
    handleResetPortfolio,
  } = usePortfolio(user);

  const {
    alerts,
    showAlerts,
    setShowAlerts,
    preselectedTicker,
    openAlertsForTicker,
    notification,
    handleAddAlert,
    handleDeleteAlert,
    triggerToastNotification,
  } = usePriceAlerts(user, stocks);

  if (loading) {
    return (
      <div className="min-h-dvh w-full flex items-center justify-center bg-bg-main">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted text-sm">Loading desk</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        authMethod={authMethod}
        setAuthMethod={setAuthMethod}
        isSigningIn={isSigningIn}
        authError={authError}
        phoneNumber={phoneNumber}
        setPhoneNumber={setPhoneNumber}
        verificationCode={verificationCode}
        setVerificationCode={setVerificationCode}
        confirmationResult={confirmationResult}
        setConfirmationResult={setConfirmationResult}
        onGoogleSignIn={handleSignIn}
        onPhoneSignIn={handlePhoneSignIn}
        onOTPVerify={handleOTPVerify}
      />
    );
  }

  return (
    <div className="flex flex-col sm:flex-row min-h-dvh bg-bg-main text-main">
      <Sidebar onSignOut={logout} />

      <main className="flex-1 min-w-0 pb-20 sm:pb-0">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-8 flex justify-between items-center bg-bg-main/90 backdrop-blur-md border-b border-border">
          {isMobileSearchOpen ? (
            <div className="flex-1 flex items-center gap-3 sm:hidden">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" strokeWidth={1.5} />
                <input
                  autoFocus
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 input-base pl-9 pr-3 text-sm placeholder:text-muted focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMobileSearchOpen(false);
                  setSearchQuery('');
                }}
                className="text-xs font-medium text-secondary hover:text-main"
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 sm:hidden">
                <div className="w-7 h-7 bg-surface border border-border rounded-lg flex items-center justify-center">
                  <TrendingUp className="text-main w-4 h-4" strokeWidth={1.5} />
                </div>
                <span className="font-display text-lg font-medium tracking-tight text-main">TradeLab</span>
              </div>

              <div className="relative w-64 lg:w-80 hidden sm:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" strokeWidth={1.5} />
                <input
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 input-base pl-9 pr-3 text-sm placeholder:text-muted focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setIsMobileSearchOpen(true)}
                  aria-label="Search"
                  className="w-9 h-9 flex items-center justify-center hover:bg-surface-raised rounded-lg transition-colors duration-150 sm:hidden"
                >
                  <Search className="w-4 h-4 text-muted" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-9 h-9 flex items-center justify-center hover:bg-surface-raised rounded-lg transition-colors duration-150"
                  title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                  aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                >
                  {theme === 'light' ? (
                    <Moon className="w-4 h-4 text-muted" strokeWidth={1.5} />
                  ) : (
                    <Sun className="w-4 h-4 text-muted" strokeWidth={1.5} />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openAlertsForTicker()}
                  aria-label="Price alerts"
                  className="relative w-9 h-9 flex items-center justify-center hover:bg-surface-raised rounded-lg transition-colors duration-150"
                >
                  <Bell className="w-4 h-4 text-muted" strokeWidth={1.5} />
                  {alerts.length > 0 && (
                    <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-brand-primary rounded-full" />
                  )}
                </button>
                <div className="pl-3 border-l border-border">
                  <Link
                    to="/settings"
                    title="Account settings"
                    aria-label="Open account settings"
                    className="flex items-center gap-2.5 px-2 py-1 -mr-2 rounded-lg hover:bg-surface-raised transition-colors duration-150"
                  >
                    <div className="text-right hidden sm:block">
                      <p className="text-xs font-medium text-main leading-tight">
                        {profile?.name || 'Trader'}
                      </p>
                      <p className="text-[11px] text-muted font-mono leading-tight mt-0.5">
                        {profile?.college || 'Paper desk'}
                      </p>
                    </div>
                    <div className="w-8 h-8 rounded-full border border-border overflow-hidden bg-surface-raised shrink-0">
                      {profile?.photoURL ? (
                        <img
                          src={profile.photoURL}
                          alt={profile.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-medium text-secondary">
                          {(profile?.name || 'T').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </div>
                  </Link>
                </div>
              </div>
            </>
          )}
        </header>

        <Suspense
          fallback={
            <div className="lab-page">
              <div className="lab-surface p-8 text-sm text-muted">Loading view</div>
            </div>
          }
        >
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
            <Route
              path="/"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={routeTransition}
                  className="lab-page space-y-6"
                >
                  <Portfolio
                    holdings={holdings}
                    virtualBalance={profile?.virtual_cash || 0}
                    totalPnl={summary.total_pnl}
                    totalPnlPct={summary.total_pnl_pct}
                    totalCurrentValue={summary.total_current_value}
                    onSelectHolding={(ticker) => {
                      selectTickerBySymbol(ticker);
                    }}
                  />
                  <TradeHistory trades={trades} />
                </motion.div>
              }
            />

            <Route
              path="/learn"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={routeTransition}
                >
                  <LearningCenter />
                </motion.div>
              }
            />

            <Route
              path="/trade"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={routeTransition}
                  className="lab-page"
                >
                  <header className="lab-page-header">
                    <div>
                      <p className="metric-label">Market</p>
                      <h1 className="lab-page-title mt-1">NSE watchlist</h1>
                      <p className="lab-page-subtitle">
                        Select any stock to inspect its 10-session trend and place a virtual order
                      </p>
                    </div>
                    <p className="text-xs font-mono text-muted tabular-nums">
                      {stocks.length} equities tracked
                    </p>
                  </header>

                  {loadingStocks && stocks.length === 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="app-panel h-40 bg-surface" />
                      ))}
                    </div>
                  ) : filteredStocks.length === 0 && extraMatches.length === 0 && !searchingRemote ? (
                    <div className="py-16 text-center card-base">
                      <Search className="w-5 h-5 text-muted mx-auto mb-3" strokeWidth={1.5} />
                      <h2 className="text-base font-medium text-main">No matching equities</h2>
                      <p className="text-secondary text-sm mt-1">
                        {searchQuery
                          ? `Nothing matched "${searchQuery}"`
                          : 'Quotes could not be loaded right now'}
                      </p>
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="mt-4 btn-secondary"
                        >
                          Clear search
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {filteredStocks.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {filteredStocks.map((stock) => (
                            <StockCard
                              key={stock.ticker}
                              stock={stock}
                              onClick={setSelectedStock}
                              onAlertClick={(item) => openAlertsForTicker(item.ticker)}
                            />
                          ))}
                        </div>
                      )}

                      {searchQuery.trim().length >= 2 && (
                        <section className="lab-surface overflow-hidden">
                          <div className="lab-surface-header bg-surface-raised">
                            <div>
                              <h2 className="text-base font-medium text-main">
                                NSE directory results
                              </h2>
                              <p className="text-xs text-muted mt-0.5">
                                Click any ticker to fetch its live quote and open an order ticket
                              </p>
                            </div>
                            <span className="text-xs font-mono text-muted">
                              {searchingRemote ? 'Searching' : `${extraMatches.length} found`}
                            </span>
                          </div>

                          {searchingRemote && extraMatches.length === 0 ? (
                            <div className="p-5 text-sm text-muted">
                              Searching NSE symbols for &quot;{searchQuery.trim()}&quot;
                            </div>
                          ) : extraMatches.length === 0 ? (
                            <div className="p-5 text-sm text-secondary">
                              No additional NSE symbols matched &quot;{searchQuery.trim()}&quot;.
                            </div>
                          ) : (
                            <div className="divide-y divide-border">
                              {extraMatches.map((item) => (
                                <button
                                  type="button"
                                  key={item.ticker}
                                  onClick={() => selectTickerBySymbol(item.ticker)}
                                  disabled={loadingQuoteTicker === item.ticker}
                                  className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-surface-raised transition-colors duration-150"
                                >
                                  <div className="min-w-0">
                                    <span className="font-mono text-sm font-medium text-main">
                                      {item.ticker}
                                    </span>
                                    <span className="ml-2 text-xs font-mono text-muted">NSE</span>
                                    <p className="text-xs text-secondary truncate mt-0.5">
                                      {item.name}
                                    </p>
                                  </div>
                                  <span className="text-xs font-mono text-brand-primary shrink-0">
                                    {loadingQuoteTicker === item.ticker
                                      ? 'Loading quote'
                                      : 'Open ticket'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </section>
                      )}
                    </div>
                  )}
                </motion.div>
              }
            />

            <Route
              path="/rank"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={routeTransition}
                >
                  <Leaderboard
                    currentUserId={profile?.uid}
                    currentUserCollege={profile?.college}
                  />
                </motion.div>
              }
            />

            <Route
              path="/group"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={routeTransition}
                >
                  <Groups userId={profile?.uid} stocks={stocks} />
                </motion.div>
              }
            />

            <Route
              path="/settings"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={routeTransition}
                >
                  <Settings
                    profile={profile}
                    onUpdateProfile={handleUpdateProfile}
                    onResetPortfolio={() => handleResetPortfolio(triggerToastNotification)}
                  />
                </motion.div>
              }
            />
            <Route
              path="*"
              element={
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={routeTransition}
                >
                  <NotFound />
                </motion.div>
              }
            />
            </Routes>
          </AnimatePresence>

          <TradePanel
            stock={selectedStock}
            user={profile}
            holdings={holdings}
            onClose={() => setSelectedStock(null)}
            onTrade={async (action, amount) => {
              await handleTrade(action, amount, selectedStock);
              setSelectedStock(null);
            }}
          />

          <AnimatePresence>
            {showAlerts && (
              <PriceAlerts
                alerts={alerts}
                stocks={stocks}
                initialTicker={preselectedTicker}
                onAddAlert={handleAddAlert}
                onDeleteAlert={handleDeleteAlert}
                onClose={() => setShowAlerts(false)}
              />
            )}
          </AnimatePresence>
        </Suspense>

        <AnimatePresence>
          {notification && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 16 }}
              exit={{ opacity: 0, y: -12 }}
              transition={routeTransition}
              className="fixed top-0 left-1/2 -translate-x-1/2 z-50 bg-surface border border-border text-main px-4 py-3 rounded-xl flex items-center gap-3 shadow-lg"
            >
              <Bell className="w-4 h-4 text-brand-primary shrink-0" strokeWidth={1.5} />
              <div>
                <p className="font-medium text-sm">
                  {notification.condition === 'RESET'
                    ? 'Portfolio reset'
                    : 'Price alert triggered'}
                </p>
                <p className="text-xs text-secondary font-mono tabular-nums">
                  {notification.condition === 'RESET'
                    ? `Cash balance restored to ${formatCurrency(notification.price)}`
                    : `${notification.ticker} ${notification.condition === 'ABOVE' ? 'above' : 'below'} ${formatCurrency(notification.price)}`}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

export default App;
