import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { supabase } from '@/db/supabase';
import type { User } from '@supabase/supabase-js';
import type { AccountType, Profile } from '@/types/types';
import { toast } from 'sonner';

/** Récupère la fiche profil liée à la session courante. */
export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();

  if (error) {
    console.error('Chargement du profil impossible :', error.message);
    return null;
  }
  return data;
}

/** Empreinte SHA-256 utilisée pour ne jamais stocker les réponses secrètes en clair. */
async function hashSecret(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Votre adresse e-mail n’est pas encore confirmée. Vérifiez votre boîte de réception.';
  }
  if (normalized.includes('user already registered')) {
    return 'Un compte existe déjà avec cette adresse e-mail.';
  }
  if (normalized.includes('password should be at least')) {
    return 'Le mot de passe doit contenir au moins 6 caractères.';
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
  }
  if (normalized.includes('unable to validate email')) {
    return 'Adresse e-mail invalide.';
  }
  return message;
}

export interface SignUpInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  username: string;
  city: string;
  phone: string;
  accountType: AccountType;
  secretQuestion: string;
  secretAnswer: string;
  secretPhrase: string;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  isPro: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (input: SignUpInput) => Promise<{ error: Error | null; needsConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const suspendedHandled = useRef(false);

  /* Restauration de la session au démarrage. */
  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!active) return;
        setUser(session?.user ?? null);
      })
      .catch((error: Error) => {
        if (!active) return;
        toast.error(`Restauration de la session impossible : ${error.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    /* Callback synchrone : aucune requête Supabase ici pour éviter les interblocages. */
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  /* Le profil est chargé séparément, à chaque changement d'utilisateur. */
  useEffect(() => {
    let active = true;

    if (!user) {
      setProfile(null);
      return () => {
        active = false;
      };
    }

    getProfile(user.id).then((data) => {
      if (!active) return;
      setProfile(data);
      if (data?.is_suspended && !suspendedHandled.current) {
        suspendedHandled.current = true;
        toast.error('Votre compte est suspendu. Contactez le support Mozice.');
        void supabase.auth.signOut();
      }
    });

    return () => {
      active = false;
    };
  }, [user]);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    const data = await getProfile(user.id);
    setProfile(data);
  }, [user]);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(translateAuthError(error.message));
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }, []);

  const signUp = useCallback(async (input: SignUpInput) => {
    try {
      const [secretAnswerHash, secretPhraseHash] = await Promise.all([
        hashSecret(input.secretAnswer),
        hashSecret(input.secretPhrase),
      ]);

      const { data, error } = await supabase.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          data: {
            first_name: input.firstName,
            last_name: input.lastName,
            username: input.username,
            city: input.city,
            phone: input.phone,
            account_type: input.accountType,
            secret_question: input.secretQuestion,
            secret_answer_hash: secretAnswerHash,
            secret_phrase_hash: secretPhraseHash,
          },
        },
      });

      if (error) throw new Error(translateAuthError(error.message));
      return { error: null, needsConfirmation: !data.session };
    } catch (error) {
      return { error: error as Error, needsConfirmation: false };
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw new Error(translateAuthError(error.message));
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  const value: AuthContextType = {
    user,
    profile,
    loading,
    isAdmin: profile?.role === 'admin',
    isPro: Boolean(profile?.account_type),
    signIn,
    signUp,
    resetPassword,
    signOut,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth doit être utilisé à l’intérieur d’un AuthProvider');
  }
  return context;
}
