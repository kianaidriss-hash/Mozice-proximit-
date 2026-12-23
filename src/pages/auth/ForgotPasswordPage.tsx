import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  HelpCircle,
  KeyRound,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const RESEND_COOLDOWN_SECONDS = 60;

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const value = email.trim();
    if (!value) {
      setError('Veuillez saisir votre adresse e-mail.');
      return;
    }
    if (!EMAIL_RE.test(value)) {
      setError('Adresse e-mail invalide.');
      return;
    }

    setSubmitting(true);
    const { error: resetError } = await resetPassword(value);
    setSubmitting(false);

    if (resetError) {
      setError(resetError.message);
      toast.error(resetError.message);
      return;
    }

    setSentEmail(value);
    setCooldown(RESEND_COOLDOWN_SECONDS);
    toast.success('Lien de récupération envoyé.');
  }

  async function handleResend() {
    if (submitting || cooldown > 0 || !sentEmail) return;
    setSubmitting(true);
    const { error: resetError } = await resetPassword(sentEmail);
    setSubmitting(false);

    if (resetError) {
      toast.error(resetError.message);
      return;
    }

    setCooldown(RESEND_COOLDOWN_SECONDS);
    toast.success('Nouveau lien de récupération envoyé.');
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mx-auto flex w-fit items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-heading text-xl font-extrabold tracking-tight">Mozice</span>
        </Link>

        <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-card md:p-8">
          {sentEmail ? (
            <>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-primary">
                <MailCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-balance font-heading text-2xl font-extrabold tracking-tight">Lien envoyé</h1>
              <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
                Si un compte est associé à <span className="font-semibold text-foreground">{sentEmail}</span>, vous
                recevrez un e-mail contenant un lien sécurisé pour définir un nouveau mot de passe.
              </p>
              <p className="mt-2 text-pretty text-xs leading-relaxed text-muted-foreground">
                Le lien expire au bout d’une heure. Pensez à vérifier vos courriers indésirables.
              </p>

              <div className="mt-5 flex flex-col gap-2 md:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResend}
                  className="min-h-11 flex-1"
                  disabled={submitting || cooldown > 0}
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  {cooldown > 0 ? `Renvoyer dans ${cooldown} s` : 'Renvoyer'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setSentEmail(null);
                    setError(null);
                    setCooldown(0);
                  }}
                  className="min-h-11 flex-1"
                  disabled={submitting}
                >
                  Changer d’adresse
                </Button>
              </div>
            </>
          ) : (
            <>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-primary">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-balance font-heading text-2xl font-extrabold tracking-tight">
                Récupération de compte
              </h1>
              <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
                Saisissez l’adresse e-mail associée à votre compte. Nous vous enverrons un lien sécurisé pour définir un
                nouveau mot de passe.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                {error ? (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" aria-hidden="true" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="space-y-2">
                  <Label htmlFor="reset-email">Adresse e-mail</Label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="reset-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="vous@etablissement.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="min-h-11 pl-9"
                      disabled={submitting}
                      aria-invalid={Boolean(error)}
                      required
                    />
                  </div>
                </div>

                <Button type="submit" className="min-h-11 w-full" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Envoi en cours…
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      Envoyer le lien de récupération
                    </>
                  )}
                </Button>
              </form>
            </>
          )}

          <div className="mt-6 border-t border-border pt-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Retour à la connexion
            </Link>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-border bg-muted p-4">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">Boîte mail inaccessible ?</p>
              <p className="mt-1 text-pretty text-xs leading-relaxed text-muted-foreground">
                La question secrète et la phrase secrète enregistrées lors de votre inscription permettent à notre
                équipe support de vérifier votre identité avant toute réinitialisation. Contactez le support Mozice en
                indiquant votre nom d’utilisateur.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
