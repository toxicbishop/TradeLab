import React from 'react';
import { Link, useLocation } from 'react-router';
import { Home, TrendingUp, Users, Trophy, Settings, LogOut, BookOpen } from 'lucide-react';
import { cn } from '../utils';

interface SidebarProps {
  onSignOut: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ onSignOut }) => {
  const location = useLocation();
  const activeTab = location.pathname;

  const menuItems = [
    { path: '/', icon: Home, label: 'Dashboard' },
    { path: '/trade', icon: TrendingUp, label: 'Market' },
    { path: '/learn', icon: BookOpen, label: 'Learning' },
    { path: '/group', icon: Users, label: 'Groups' },
    { path: '/rank', icon: Trophy, label: 'Rankings' },
  ];

  return (
    <>
      <aside className="hidden sm:flex w-16 lg:w-60 h-screen sticky top-0 flex-col border-r border-border bg-bg-rail shrink-0">
        <div className="px-4 py-4 lg:px-5 lg:py-4 border-b border-border flex items-center gap-3 h-14">
          <div className="w-8 h-8 bg-surface border border-border rounded-lg flex items-center justify-center shrink-0">
            <TrendingUp className="text-main w-4 h-4" strokeWidth={1.5} />
          </div>
          <div className="hidden lg:flex flex-col min-w-0">
            <span className="font-display text-lg font-medium tracking-tight text-main leading-none">
              TradeLab
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted mt-1 leading-none">
              <span className="w-1.5 h-1.5 rounded-full bg-positive shrink-0" />
              NSE · Paper desk
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary">
          {menuItems.map((item) => {
            const isActive = activeTab === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'w-full h-9 flex items-center justify-center lg:justify-start gap-2.5 px-2.5 rounded-lg text-[14px] font-medium border transition-colors duration-150',
                  isActive
                    ? 'bg-surface text-main border-border'
                    : 'border-transparent text-secondary hover:bg-surface-raised hover:text-main'
                )}
                title={item.label}
              >
                <item.icon
                  className={cn(
                    'w-4 h-4 shrink-0',
                    isActive ? 'text-brand-primary' : 'text-muted'
                  )}
                  strokeWidth={1.5}
                />
                <span className="hidden lg:block truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-3 py-3 space-y-1 border-t border-border">
          <Link
            to="/settings"
            className={cn(
              'w-full h-9 flex items-center justify-center lg:justify-start gap-2.5 px-2.5 rounded-lg text-[14px] font-medium border transition-colors duration-150',
              activeTab === '/settings'
                ? 'bg-surface text-main border-border'
                : 'border-transparent text-secondary hover:bg-surface-raised hover:text-main'
            )}
            title="Settings"
          >
            <Settings
              className={cn(
                'w-4 h-4 shrink-0',
                activeTab === '/settings' ? 'text-brand-primary' : 'text-muted'
              )}
              strokeWidth={1.5}
            />
            <span className="hidden lg:block">Settings</span>
          </Link>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full h-9 flex items-center justify-center lg:justify-start gap-2.5 px-2.5 rounded-lg text-[14px] font-medium text-muted hover:bg-surface-raised hover:text-negative transition-colors duration-150"
            title="Sign out"
          >
            <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span className="hidden lg:block">Sign out</span>
          </button>
        </div>
      </aside>

      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 h-16 bg-bg-rail/95 backdrop-blur-md border-t border-border flex items-center justify-around px-2 z-40 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        {menuItems.map((item) => {
          const isActive = activeTab === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                'flex flex-col items-center justify-center gap-1 min-w-12 h-12 px-2 rounded-lg transition-colors duration-150',
                isActive ? 'text-main bg-surface' : 'text-muted'
              )}
            >
              <item.icon
                className={cn('w-4 h-4', isActive ? 'text-brand-primary' : 'text-muted')}
                strokeWidth={1.5}
              />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
};

export default Sidebar;
