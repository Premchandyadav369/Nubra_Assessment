import { isSupabaseConfigured, supabase } from '@/integrations/supabaseClient';
import type { ExperienceMode, UserProfile } from '@/types/trading';

interface StoredLocalAccount {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  salt: string;
  experienceMode: ExperienceMode;
  createdAt: string;
}

const LOCAL_USERS_KEY = 'nubra_local_auth_users_v1';
const ACTIVE_SESSION_KEY = 'nubra_active_session_v1';

export const DEMO_USER_PROFILE: UserProfile = {
  id: 'demo_user',
  email: 'demo@nubra.trade',
  fullName: 'Evaluator Demo Account',
  isDemo: true,
  experienceMode: 'BEGINNER',
  createdAt: '2026-12-01T00:00:00.000Z',
};

async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback for non-secure test contexts
  let hash = 0;
  const raw = `${salt}:${password}`;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16);
}

function readLocalUsers(): StoredLocalAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users: StoredLocalAccount[]): void {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

export function getPersistedSessionUser(): UserProfile {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return DEMO_USER_PROFILE;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return DEMO_USER_PROFILE;
  }
}

export function persistSessionUser(user: UserProfile): void {
  try {
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

export async function signUpUser(
  email: string,
  password: string,
  fullName: string,
): Promise<{ user?: UserProfile; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail.includes('@')) {
    return { error: 'Enter a valid email address.' };
  }
  if (password.length < 8) {
    return { error: 'Password must be at least 8 characters.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { full_name: fullName.trim() } },
    });
    if (error) return { error: error.message };
    if (data.user) {
      const profile: UserProfile = {
        id: data.user.id,
        email: normalizedEmail,
        fullName: fullName.trim() || normalizedEmail.split('@')[0],
        isDemo: false,
        experienceMode: 'BEGINNER',
        createdAt: new Date().toISOString(),
      };
      persistSessionUser(profile);
      return { user: profile };
    }
  }

  const users = readLocalUsers();
  if (users.some((u) => u.email === normalizedEmail)) {
    return { error: 'An account with this email already exists.' };
  }

  const salt = crypto.randomUUID().slice(0, 12);
  const passwordHash = await hashPassword(password, salt);
  const account: StoredLocalAccount = {
    id: `usr_${crypto.randomUUID().slice(0, 12)}`,
    email: normalizedEmail,
    fullName: fullName.trim() || normalizedEmail.split('@')[0],
    passwordHash,
    salt,
    experienceMode: 'BEGINNER',
    createdAt: new Date().toISOString(),
  };

  writeLocalUsers([...users, account]);
  const profile: UserProfile = {
    id: account.id,
    email: account.email,
    fullName: account.fullName,
    isDemo: false,
    experienceMode: account.experienceMode,
    createdAt: account.createdAt,
  };
  persistSessionUser(profile);
  return { user: profile };
}

export async function signInUser(
  email: string,
  password: string,
): Promise<{ user?: UserProfile; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) return { error: error.message };
    if (data.user) {
      const profile: UserProfile = {
        id: data.user.id,
        email: normalizedEmail,
        fullName: (data.user.user_metadata?.full_name as string) || normalizedEmail.split('@')[0],
        isDemo: false,
        experienceMode: 'BEGINNER',
        createdAt: data.user.created_at ?? new Date().toISOString(),
      };
      persistSessionUser(profile);
      return { user: profile };
    }
  }

  const users = readLocalUsers();
  const found = users.find((u) => u.email === normalizedEmail);
  if (!found) {
    return { error: 'Invalid email or password.' };
  }

  const checkHash = await hashPassword(password, found.salt);
  if (checkHash !== found.passwordHash) {
    return { error: 'Invalid email or password.' };
  }

  const profile: UserProfile = {
    id: found.id,
    email: found.email,
    fullName: found.fullName,
    isDemo: false,
    experienceMode: found.experienceMode,
    createdAt: found.createdAt,
  };
  persistSessionUser(profile);
  return { user: profile };
}

export async function requestPasswordReset(email: string): Promise<{ ok: boolean; message: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail.includes('@')) {
    return { ok: false, message: 'Enter a valid email address.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail);
    if (error) return { ok: false, message: error.message };
    return {
      ok: true,
      message: 'Password reset link dispatched via configured authentication service.',
    };
  }

  return {
    ok: true,
    message:
      'Simulated Auth: If an account matches this email, password reset instructions have been logged for this local session.',
  };
}

export async function signOutToDemo(): Promise<UserProfile> {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut().catch(() => {});
  }
  persistSessionUser(DEMO_USER_PROFILE);
  return DEMO_USER_PROFILE;
}
