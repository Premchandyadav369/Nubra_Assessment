import { useId, useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured } from '@/integrations/supabaseClient';
import { requestPasswordReset, signInUser, signUpUser } from '@/services/authService';
import { useTradingStore } from '@/stores/useTradingStore';
import { ModalDialog } from '@/components/common/ModalDialog';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { setUserSession } = useTradingStore();
  const [tab, setTab] = useState<'login' | 'signup' | 'forgot'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nameId = useId();
  const emailId = useId();
  const emailHintId = useId();
  const passwordId = useId();
  const passwordHintId = useId();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSubmitting(true);

    try {
      if (tab === 'forgot') {
        const res = await requestPasswordReset(email);
        setStatusMsg({ type: res.ok ? 'success' : 'error', text: res.message });
      } else if (tab === 'signup') {
        const res = await signUpUser(email, password, fullName);
        if (res.error) {
          setStatusMsg({ type: 'error', text: res.error });
        } else if (res.user) {
          setUserSession(res.user);
          onClose();
        }
      } else {
        const res = await signInUser(email, password);
        if (res.error) {
          setStatusMsg({ type: 'error', text: res.error });
        } else if (res.user) {
          setUserSession(res.user);
          onClose();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={open} title="Nubra account access" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center gap-2.5 rounded-lg border border-subtle bg-[var(--bg-elevated)] p-3 text-xs text-muted">
          <ShieldCheck className="h-4 w-4 text-pos shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>
            {isSupabaseConfigured
              ? 'Connected to Supabase Auth with isolated per-user portfolios.'
              : 'Isolated local auth: personal accounts stay separate from the evaluator demo account.'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--bg-elevated)] p-1 border border-subtle text-xs">
          {(
            [
              ['login', 'Sign in'],
              ['signup', 'Create account'],
              ['forgot', 'Reset password'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setStatusMsg(null);
              }}
              className={`rounded-md py-1.5 font-medium transition-colors ${
                tab === key
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-muted hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} method="POST" className="space-y-4">
          {tab === 'signup' && (
            <div className="space-y-1">
              <label htmlFor={nameId} className="block text-xs font-medium">
                Full name <span aria-hidden="true">*</span>
              </label>
              <input
                id={nameId}
                name="fullName"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full h-10 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor={emailId} className="block text-xs font-medium">
              Email address <span aria-hidden="true">*</span>
            </label>
            <span id={emailHintId} className="block text-xs text-muted">
              Format: you@example.com
            </span>
            <input
              id={emailId}
              name="email"
              type="email"
              required
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={emailHintId}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-10 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-sm"
            />
          </div>

          {tab !== 'forgot' && (
            <div className="space-y-1">
              <label htmlFor={passwordId} className="block text-xs font-medium">
                Password <span aria-hidden="true">*</span>
              </label>
              <span id={passwordHintId} className="block text-xs text-muted">
                Minimum 8 characters
              </span>
              <div className="relative">
                <input
                  id={passwordId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                  aria-describedby={passwordHintId}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 rounded-lg border border-subtle bg-[var(--bg-elevated)] pl-3 pr-10 text-sm"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded text-muted hover:text-[var(--text-primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          )}

          {statusMsg && (
            <div
              role="alert"
              className={`rounded-lg border p-3 text-xs ${
                statusMsg.type === 'error'
                  ? 'border-[var(--neg)]/40 bg-rose-500/10 text-neg'
                  : 'border-[var(--pos)]/40 bg-emerald-500/10 text-pos'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-press rounded-lg border border-subtle px-4 py-2 text-xs font-medium hover:bg-[var(--bg-elevated)]"
            >
              Continue in demo
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-press rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {submitting
                ? 'Working...'
                : tab === 'login'
                  ? 'Sign in'
                  : tab === 'signup'
                    ? 'Create isolated account'
                    : 'Send reset instructions'}
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
