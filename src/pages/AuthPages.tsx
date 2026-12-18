
import React, { useEffect, useState } from 'react';
import { Lock, Sparkles, UserPlus, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { CyberQuestLogo } from '../components/VisualWidgets';
import { apiRequest } from '../lib/api';
import type { AppPage, UserProfile } from '../types/cyberquest';

interface AuthPagesProps {
  mode: 'login' | 'register' | 'admin-login';
  onNavigate: (page: AppPage) => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export function AuthPages({ mode, onNavigate, onAuthenticated }: AuthPagesProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'claim-admin'>(
    mode === 'register' ? 'register' : 'login'
  );

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [bootstrapStatus, setBootstrapStatus] = useState<{
    adminExists: boolean;
    envPasscodeConfigured: boolean;
  }>({
    adminExists: true,
    envPasscodeConfigured: false,
  });

  const isAdminLogin = mode === 'admin-login';

  useEffect(() => {
    setAuthTab(mode === 'register' ? 'register' : 'login');
    setError(null);
  }, [mode]);

  useEffect(() => {
    apiRequest<{ adminExists: boolean; envPasscodeConfigured: boolean }>(
      '/api/auth/bootstrap-status'
    )
      .then(setBootstrapStatus)
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (authTab === 'login') {
        const res = await apiRequest<{ token: string; user: UserProfile }>(
          '/api/auth/login',
          {
            method: 'POST',
            body: JSON.stringify({ email, password }),
          }
        );

        if (isAdminLogin && res.user.role !== 'admin') {
          setError('Access denied. This login is only for administrators.');
          return;
        }

        onAuthenticated(res.token, res.user);
      } else if (authTab === 'register') {
        const res = await apiRequest<{ token: string; user: UserProfile }>(
          '/api/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({ email, name, handle, password }),
          }
        );

        onAuthenticated(res.token, res.user);
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>(
          '/api/auth/claim-admin',
          {
            method: 'POST',
            body: JSON.stringify({ email, name, password, passcode }),
          }
        );

        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative cq-grid-backdrop min-h-[calc(100vh-10rem)] flex items-center">
      <div className="max-w-5xl w-full mx-auto px-6 py-12 lg:py-16">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
        >
          <div className="lg:col-span-5 p-8 rounded-2xl cq-surface flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2.5 text-[#00E676] text-xs font-mono uppercase tracking-wider">
                <CyberQuestLogo size="xs" />
                <span>CyberQuest Access Gateway</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF] text-balance">
                {isAdminLogin
                  ? 'Administrator Sign In'
                  : authTab === 'login'
                    ? 'Sign in to your cyber training console'
                    : authTab === 'register'
                      ? 'Create your student profile'
                      : 'Claim platform administrator console'}
              </h1>

              <p className="text-sm text-[#9AA9BE] leading-relaxed">
                {isAdminLogin
                  ? 'Secure administrator access. Sign in using your existing admin account to manage the CyberQuest platform.'
                  : authTab === 'claim-admin'
                    ? 'Claim the first administrator account to manage curriculum, puzzles, exams, and analytics.'
                    : 'Your progress, solved puzzles, unlocked stages, saved notes, and examination certificates are persisted securely on the server.'}
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-800/80 text-xs text-[#9AA9BE]">
              <div className="flex items-center gap-2 text-[#00D9FF]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Zero Knowledge to Stage 10 Mastery</span>
              </div>
              <p>Session tokens are held in memory and verified server-side.</p>
              <p>Passwords are salted and securely hashed before storage.</p>
            </div>
          </div>

          <div className="lg:col-span-7 p-8 rounded-2xl cq-surface-glass">
            <div className="flex flex-col items-center text-center mb-6 pb-5 border-b border-slate-800/80">
              <CyberQuestLogo
                size="lg"
                showWordmark
                subtitle="From Zero Knowledge to Cybersecurity Mastery"
              />
            </div>

            {isAdminLogin ? (
              <div className="mb-6 text-center">
                <div className="inline-flex items-center gap-2 text-[#00F5A0] text-sm font-semibold">
                  <ShieldCheck className="w-5 h-5" />
                  Administrator Portal
                </div>
                <p className="text-xs text-[#9AA9BE] mt-2">
                  Only existing administrator accounts can sign in here.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#05080F] border border-slate-800 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    onNavigate('login');
                  }}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-[#0D1728] text-[#F5F8FF] border border-slate-700'
                      : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
                  }`}
                >
                  Sign In
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    onNavigate('register');
                  }}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-[#0D1728] text-[#F5F8FF] border border-slate-700'
                      : 'text-[#9AA9BE] hover:text-[#F5F8FF]'
                  }`}
                >
                  Create Student Account
                </button>

                {!bootstrapStatus.adminExists && (
                  <button
                    type="button"
                    onClick={() => setAuthTab('claim-admin')}
                    className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      authTab === 'claim-admin'
                        ? 'bg-[#00F5A0]/15 text-[#00F5A0] border border-[#00F5A0]/35'
                        : 'text-[#9AA9BE] hover:text-[#00F5A0]'
                    }`}
                  >
                    Claim First Admin
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {(authTab === 'register' || authTab === 'claim-admin') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#9AA9BE] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700/80 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
                    />
                  </div>

                  {authTab === 'register' && (
                    <div>
                      <label className="block text-xs font-medium text-[#9AA9BE] mb-1.5">
                        Operator Handle (Optional)
                      </label>
                      <input
                        type="text"
                        value={handle}
                        onChange={(e) => setHandle(e.target.value)}
                        placeholder="cipher_owl"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700/80 text-sm font-mono text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#9AA9BE] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="learner@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700/80 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9AA9BE] mb-1.5">
                  Password{' '}
                  {authTab !== 'login' && (
                    <span className="text-slate-500">(minimum 8 characters)</span>
                  )}
                </label>
                <input
                  type="password"
                  required
                  minLength={authTab === 'login' ? 1 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700/80 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
                />
              </div>

              {authTab === 'claim-admin' && bootstrapStatus.envPasscodeConfigured && (
                <div>
                  <label className="block text-xs font-medium text-[#9AA9BE] mb-1.5">
                    Server Admin Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Configured ADMIN_PASSCODE"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700/80 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
                  />
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
              >
                {isAdminLogin || authTab === 'login' ? (
                  <Lock className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}

                <span>
                  {loading
                    ? 'Verifying...'
                    : isAdminLogin
                      ? 'Sign In as Administrator'
                      : authTab === 'login'
                        ? 'Sign In'
                        : authTab === 'register'
                          ? 'Create Student Account'
                          : 'Claim Administrator Account'}
                </span>
              </button>

              {isAdminLogin && (
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="w-full text-xs text-[#9AA9BE] hover:text-[#00D9FF] py-2 cursor-pointer"
                >
                  Back to Student Sign In
                </button>
              )}
            </form>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
