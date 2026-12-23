import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { AuthShell, type AuthHighlight } from '@/components/auth/AuthShell';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const HIGHLIGHTS: AuthHighlight[] = [
  {
    icon: TrendingUp,
    tone: 'primary',
    title: 'Visibilité en temps réel',
    description: 'Suivez les vues, les contacts et les réservations de vos annonces.',
  },
  {
    icon: MessageSquare,
    tone: 'sky',
    title: 'Messagerie centralisée',
    description: 'Échangez avec vos clients depuis un seul espace professionnel.',
  },
  {
    icon: ShieldCheck,
    tone: 'violet',
    title: 'Compte sécurisé',
    description: 'Accès protégé, données chiffrées et connexion vérifiée.',
  },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export default function LoginPage() {
  const { signIn, user, profile, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const from = (location.state as { from?: string } | null)?.from;

  const destination = useMemo(() => {
    if (from && from !== '/login' && from !== '/register' && from !== '/forgot-password') return from;
    if (profile?.role === 'admin') return '/admin';
    if (profile?.account_type) return '/pro';
    return '/';
  }, [from, profile]);

  /* Redirection dès qu'une session existe (déjà connecté ou connexion réussie). */
  useEffect(() => {
    if (loading || !user) return;
    if (profile) {
      navigate(destination, { replace: true });
      return;
    }
    const timer = window.setTimeout(() => navigate(destination, { replace: true }), 1600);
    return () => window.clearTimeout(timer);
  }, [loading, user, profile, destination, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const value = email.trim();
    const nextErrors: { email?: string; password?: string } = {};
    if (!value) nextErrors.email = 'Veuillez saisir votre adresse e-mail.';
    else if (!EMAIL_RE.test(value)) nextErrors.email = 'Adresse e-mail invalide.';
    if (!password) nextErrors.password = 'Veuillez saisir votre mot de passe.';

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const { error: signInError } = await signIn(value, password);

    if (signInError) {
      setSubmitting(false);
      setError(signInError.message);
      toast.error(signInError.message);
      return;
    }

    toast.success('Connexion réussie. Redirection en cours…');
  }

  return (
    <AuthShell
      eyebrow="Espace professionnel"
      title="Connexion"
      description="Accédez à votre tableau de bord pour gérer vos annonces, vos clients et votre abonnement."
      panelTitle="Espace professionnel"
      panelText="Votre établissement mérite d’être trouvé."
      highlights={HIGHLIGHTS}
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link to="/register" className="font-semibold text-primary underline-offset-4 hover:underline">
            Inscription professionnelle
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription className="break-words">{error}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="login-email">Adresse e-mail</Label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="vous@etablissement.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setFieldErrors((previous) => ({ ...previous, email: undefined }));
              }}
              className="min-h-11 pl-9"
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              required
            />
          </div>
          {fieldErrors.email ? (
            <p id="login-email-error" className="text-xs font-medium text-destructive">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Label htmlFor="login-password">Mot de passe</Label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              Mot de passe oublié ?
            </Link>
          </div>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Votre mot de passe"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setFieldErrors((previous) => ({ ...previous, password: undefined }));
              }}
              className="min-h-11 pl-9 pr-12"
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="login-password-error" className="text-xs font-medium text-destructive">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <Button type="submit" className="min-h-11 w-full gap-2" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Connexion…
            </>
          ) : (
            <>
              Se connecter
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </Button>

        <p className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-pretty text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          Vos identifiants sont transmis de façon sécurisée. Ne partagez jamais votre mot de passe.
        </p>
      </form>
    </AuthShell>
  );
}
