import React, { useState, useEffect } from 'react';
import { User, Shield, Wallet, Trash2, Save, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '../utils';
import { UserProfile } from '../types';

interface SettingsProps {
  profile: UserProfile | null;
  onUpdateProfile: (data: { name?: string; bio?: string; college?: string }) => Promise<void>;
  onResetPortfolio: () => Promise<void>;
}

const Settings: React.FC<SettingsProps> = ({
  profile,
  onUpdateProfile,
  onResetPortfolio,
}) => {
  const [activeSection, setActiveSection] = useState<'profile' | 'security' | 'account'>('profile');
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorDetail, setErrorDetail] = useState<string>('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const [name, setName] = useState(profile?.name || '');
  const [college, setCollege] = useState(profile?.college || '');
  const [bio, setBio] = useState(profile?.bio || '');

  useEffect(() => {
    setName(profile?.name || '');
    setCollege(profile?.college || '');
    setBio(profile?.bio || '');
  }, [profile?.name, profile?.college, profile?.bio]);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    setSaveStatus('idle');
    setErrorDetail('');
    try {
      await onUpdateProfile({
        name: name.trim(),
        college: college.trim(),
        bio: bio.trim(),
      });
      setSaveStatus('success');
      window.setTimeout(() => setSaveStatus('idle'), 3000);
    } catch (err: unknown) {
      setSaveStatus('error');
      setErrorDetail(err instanceof Error ? err.message : 'Could not save profile changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setIsResetting(true);
    setErrorDetail('');
    try {
      await onResetPortfolio();
      setShowResetConfirm(false);
    } catch (err: unknown) {
      setErrorDetail(err instanceof Error ? err.message : 'Failed to reset portfolio');
    } finally {
      setIsResetting(false);
    }
  };

  const sections: { id: typeof activeSection; label: string; icon: typeof User }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'account', label: 'Paper account', icon: Wallet },
  ];

  return (
    <div className="lab-page max-w-4xl">
      <header className="lab-page-header">
        <div>
          <p className="metric-label">Preferences</p>
          <h1 className="lab-page-title mt-1">Account settings</h1>
          <p className="lab-page-subtitle">
            Manage your trader profile, campus cohort tag, and virtual balance
          </p>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-6">
        <nav className="w-full md:w-56 shrink-0 space-y-1" aria-label="Settings sections">
          {sections.map((section) => {
            const active = activeSection === section.id;
            return (
              <button
                type="button"
                key={section.id}
                onClick={() => {
                  setActiveSection(section.id);
                  setErrorDetail('');
                }}
                className={cn(
                  'w-full h-9 flex items-center gap-2.5 px-3 rounded-lg text-sm font-medium border transition-colors duration-150',
                  active
                    ? 'bg-surface text-main border-border'
                    : 'border-transparent text-secondary hover:bg-surface-raised hover:text-main'
                )}
              >
                <section.icon
                  className={cn('w-4 h-4 shrink-0', active ? 'text-brand-primary' : 'text-muted')}
                  strokeWidth={1.5}
                />
                <span>{section.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex-1 card-base p-6">
          {activeSection === 'profile' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-medium text-main">Trader profile</h2>
                <p className="text-xs text-muted mt-0.5">
                  Your campus name links your portfolio to the Campus leaderboard tab
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">
                    Display name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-10 input-base px-3 text-sm focus:outline-none"
                    placeholder="Your name"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">
                    College or campus
                  </label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="w-full h-10 input-base px-3 text-sm focus:outline-none"
                    placeholder="e.g. KSIT Bengaluru"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-secondary mb-1.5">
                    Trading bio
                  </label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={3}
                    className="w-full input-base p-3 text-sm focus:outline-none resize-none"
                    placeholder="Note your strategy or sectors you study"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  {saveStatus === 'success' && (
                    <span className="text-positive inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                      Changes saved
                    </span>
                  )}
                  {saveStatus === 'error' && (
                    <span className="text-negative inline-flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" strokeWidth={1.5} />
                      {errorDetail || 'Failed to save'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={isSaving}
                  className="btn-primary"
                >
                  {isSaving ? (
                    <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" strokeWidth={1.5} />
                  )}
                  <span>Save changes</span>
                </button>
              </div>
            </div>
          )}

          {activeSection === 'security' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-medium text-main">Authentication</h2>
                <p className="text-xs text-muted mt-0.5">
                  API requests are verified using short-lived Firebase ID tokens
                </p>
              </div>

              <div className="p-4 rounded-lg bg-surface-raised border border-border flex items-start gap-3">
                <Shield className="w-4 h-4 text-positive shrink-0 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-medium text-main">Firebase session active</p>
                  <p className="text-xs text-secondary mt-1">
                    Signed in as{' '}
                    <span className="font-mono text-main">{profile?.email || profile?.uid}</span>.
                    Account credentials are managed by your sign-in provider.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'account' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-medium text-main">Paper balance reset</h2>
                <p className="text-xs text-muted mt-0.5">
                  Start a clean ledger at ₹10,000 virtual cash
                </p>
              </div>

              <div className="p-5 rounded-lg bg-negative/5 border border-negative/20">
                <div className="flex items-start gap-3">
                  <Trash2 className="w-4 h-4 text-negative shrink-0 mt-0.5" strokeWidth={1.5} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-main">Reset virtual portfolio</p>
                    <p className="text-xs text-secondary mt-1 leading-relaxed">
                      This deletes all open holdings and trade journal entries and restores your virtual cash balance to ₹10,000.
                    </p>

                    {errorDetail && (
                      <p className="text-xs text-negative mt-3">{errorDetail}</p>
                    )}

                    {!showResetConfirm ? (
                      <button
                        type="button"
                        onClick={() => setShowResetConfirm(true)}
                        className="mt-4 h-9 px-3.5 rounded-lg border border-negative/30 bg-negative/10 hover:bg-negative/15 text-negative text-xs font-medium transition-colors duration-150"
                      >
                        Reset portfolio
                      </button>
                    ) : (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleReset}
                          disabled={isResetting}
                          className="h-9 px-3.5 rounded-lg bg-negative text-white text-xs font-medium hover:opacity-90 transition-opacity duration-150 disabled:opacity-50"
                        >
                          {isResetting ? 'Resetting' : 'Confirm reset'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowResetConfirm(false)}
                          className="btn-secondary h-9 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
