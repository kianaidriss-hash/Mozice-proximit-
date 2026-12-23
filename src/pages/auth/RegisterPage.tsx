import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Car,
  Check,
  Home,
  Loader2,
  MailCheck,
  MessageSquare,
  Sparkles,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { AuthShell, type AuthHighlight } from '@/components/auth/AuthShell';
import { createBusiness, fetchCities } from '@/services/api';
import { ACCOUNT_TYPES, SECRET_QUESTIONS } from '@/lib/constants';
import type { AccountType } from '@/types/types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const TYPE_ICONS: Record<AccountType, typeof Building2> = {
  hotel: Building2,
  apartment: Home,
  restaurant: Utensils,
  car_rental: Car,
};

const STEPS = [
  { id: 1, label: 'Identité' },
  { id: 2, label: 'Compte' },
  { id: 3, label: 'Sécurité' },
] as const;

const AUTH_HIGHLIGHTS: AuthHighlight[] = [
  {
    icon: Sparkles,
    tone: 'primary',
    title: 'Essai gratuit de 7 jours',
    description: 'Toutes les fonctionnalités, sans engagement et sans carte bancaire.',
  },
  {
    icon: Building2,
    tone: 'sky',
    title: 'Visibilité publique',
    description: 'Votre fiche apparaît dans les résultats de recherche de votre ville.',
  },
  {
    icon: MessageSquare,
    tone: 'violet',
    title: 'Messagerie client',
    description: 'Échangez directement avec les voyageurs intéressés par vos offres.',
  },
  {
    icon: TrendingUp,
    tone: 'amber',
    title: 'Statistiques',
    description: 'Suivez les vues, les contacts et la performance de vos annonces.',
  },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
const PHONE_RE = /^\+?[0-9\s().-]{6,20}$/;

interface RegisterForm {
  firstName: string;
  lastName: string;
  username: string;
  city: string;
  phone: string;
  email: string;
  accountType: AccountType | '';
  password: string;
  confirmPassword: string;
  secretQuestion: string;
  secretAnswer: string;
  secretPhrase: string;
  acceptTerms: boolean;
  acceptPrivacy: boolean;
}

const INITIAL_FORM: RegisterForm = {
  firstName: '',
  lastName: '',
  username: '',
  city: '',
  phone: '',
  email: '',
  accountType: '',
  password: '',
  confirmPassword: '',
  secretQuestion: '',
  secretAnswer: '',
  secretPhrase: '',
  acceptTerms: false,
  acceptPrivacy: false,
};

function passwordChecks(value: string) {
  return [
    { label: '8 caractères minimum', ok: value.length >= 8 },
    { label: 'Une majuscule', ok: /[A-Z]/.test(value) },
    { label: 'Un chiffre', ok: /\d/.test(value) },
    { label: 'Un symbole', ok: /[^A-Za-z0-9]/.test(value) },
  ];
}

function validateStep(step: number, form: RegisterForm): Record<string, string> {
  const errors: Record<string, string> = {};

  if (step === 1) {
    if (form.firstName.trim().length < 2) errors.firstName = 'Indiquez votre prénom (2 caractères minimum).';
    if (form.lastName.trim().length < 2) errors.lastName = 'Indiquez votre nom (2 caractères minimum).';
    if (!form.username.trim()) {
      errors.username = "Choisissez un nom d'utilisateur.";
    } else if (!USERNAME_RE.test(form.username.trim())) {
      errors.username = '3 à 20 caractères : lettres, chiffres et tiret bas (_) uniquement.';
    }
    if (!form.city) errors.city = 'Sélectionnez votre ville.';
    if (!form.phone.trim()) {
      errors.phone = 'Indiquez un numéro de téléphone.';
    } else if (!PHONE_RE.test(form.phone.trim())) {
      errors.phone = 'Numéro de téléphone invalide.';
    }
    if (!form.email.trim()) {
      errors.email = 'Indiquez votre adresse e-mail.';
    } else if (!EMAIL_RE.test(form.email.trim())) {
      errors.email = 'Adresse e-mail invalide.';
    }
  }

  if (step === 2) {
    if (!form.accountType) errors.accountType = 'Sélectionnez votre type de compte.';
    if (!form.password) {
      errors.password = 'Choisissez un mot de passe.';
    } else if (!passwordChecks(form.password).every((check) => check.ok)) {
      errors.password = 'Le mot de passe ne respecte pas encore toutes les règles.';
    }
    if (!form.confirmPassword) {
      errors.confirmPassword = 'Confirmez votre mot de passe.';
    } else if (form.confirmPassword !== form.password) {
      errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
    }
  }

  if (step === 3) {
    if (!form.secretQuestion) errors.secretQuestion = 'Choisissez une question secrète.';
    if (form.secretAnswer.trim().length < 3) errors.secretAnswer = 'Réponse trop courte (3 caractères minimum).';
    if (form.secretPhrase.trim().length < 6) errors.secretPhrase = 'Phrase trop courte (6 caractères minimum).';
    if (!form.acceptTerms) errors.acceptTerms = 'Vous devez accepter les conditions générales.';
    if (!form.acceptPrivacy) errors.acceptPrivacy = 'Vous devez accepter la politique de confidentialité.';
  }

  return errors;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs font-medium text-destructive">{message}</p>;
}

function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="mt-6 flex items-center gap-2" aria-label="Étapes de l’inscription">
      {STEPS.map((item, index) => {
        const done = current > item.id;
        const active = current === item.id;
        return (
          <li key={item.id} className="flex min-w-0 items-center gap-2">
            {index > 0 ? <span aria-hidden="true" className="h-px w-3 shrink-0 bg-border md:w-5" /> : null}
            <span
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tabular',
                done && 'border-primary bg-primary text-primary-foreground',
                active && 'border-primary bg-card text-primary',
                !done && !active && 'border-border bg-muted text-muted-foreground',
              )}
              aria-current={active ? 'step' : undefined}
            >
              {done ? <Check className="h-3 w-3" aria-hidden="true" /> : item.id}
            </span>
            <span
              className={cn(
                'min-w-0 truncate text-[11px] font-medium md:text-xs',
                active ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {item.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function RegisterPage() {
  const { signUp, user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState<RegisterForm>(INITIAL_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [cities, setCities] = useState<Awaited<ReturnType<typeof fetchCities>>>([]);
  const [citiesLoading, setCitiesLoading] = useState(true);
  const [pendingSetup, setPendingSetup] = useState<{
    name: string;
    accountType: AccountType;
    city: string;
    phone: string;
  } | null>(null);
  const setupStartedRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetchCities()
      .then((data) => {
        if (active) setCities(data);
      })
      .catch((error: Error) => {
        console.error('Chargement des villes impossible', error.message);
      })
      .finally(() => {
        if (active) setCitiesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  /* Once the session is live, create the professional record and open the dashboard. */
  useEffect(() => {
    if (!pendingSetup || !user || setupStartedRef.current) return;
    setupStartedRef.current = true;
    void (async () => {
      try {
        await createBusiness({
          ownerId: user.id,
          name: pendingSetup.name,
          accountType: pendingSetup.accountType,
          city: pendingSetup.city,
          phone: pendingSetup.phone,
        });
      } catch (error) {
        console.error('Création de la fiche professionnelle impossible', error);
      }
      try {
        await refreshProfile();
      } catch (error) {
        console.error('Rafraîchissement du profil impossible', error);
      }
      navigate('/pro', { replace: true });
    })();
  }, [pendingSetup, user, refreshProfile, navigate]);

  function update<K extends keyof RegisterForm>(key: K, value: RegisterForm[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  function goNext() {
    const stepErrors = validateStep(step, form);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) {
      toast.error('Corrigez les champs signalés pour continuer.');
      return;
    }
    setStep((value) => Math.min(STEPS.length, value + 1));
  }

  function goBack() {
    setErrors({});
    setSubmitError(null);
    setStep((value) => Math.max(1, value - 1));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const stepErrors = validateStep(3, form);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) {
      toast.error('Vérifiez les champs signalés avant de créer votre compte.');
      return;
    }

    setSubmitError(null);
    setSubmitting(true);

    const { error, needsConfirmation } = await signUp({
      email: form.email.trim(),
      password: form.password,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      username: form.username.trim(),
      city: form.city,
      phone: form.phone.trim(),
      accountType: form.accountType as AccountType,
      secretQuestion: form.secretQuestion,
      secretAnswer: form.secretAnswer.trim(),
      secretPhrase: form.secretPhrase.trim(),
    });

    if (error) {
      setSubmitting(false);
      setSubmitError(error.message);
      toast.error(error.message);
      return;
    }

    if (needsConfirmation) {
      setSubmitting(false);
      setConfirmationEmail(form.email.trim());
      toast.success('Compte créé. Vérifiez votre boîte mail pour l’activer.');
      return;
    }

    setPendingSetup({
      name: `${form.firstName.trim()} ${form.lastName.trim()}`,
      accountType: form.accountType as AccountType,
      city: form.city,
      phone: form.phone.trim(),
    });
  }

  if (confirmationEmail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-card md:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-primary">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-balance font-heading text-2xl font-extrabold tracking-tight">
            Vérifiez votre boîte mail
          </h1>
          <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">
            Un lien d’activation a été envoyé à{' '}
            <span className="font-semibold text-foreground">{confirmationEmail}</span>. Cliquez sur ce lien pour activer
            votre compte, puis connectez-vous.
          </p>
          <p className="mt-2 text-pretty text-xs leading-relaxed text-muted-foreground">
            Pensez à vérifier vos courriers indésirables si le message n’apparaît pas dans les minutes qui suivent.
          </p>
          <Button asChild className="mt-6 min-h-11 w-full">
            <Link to="/login">Aller à la connexion</Link>
          </Button>
        </div>
      </div>
    );
  }

  const checks = passwordChecks(form.password);

  return (
    <AuthShell
      eyebrow="Inscription"
      title="Créer un compte professionnel"
      description="Trois étapes pour publier votre établissement et démarrer votre essai gratuit."
      panelTitle="Rejoindre Mozice"
      panelText="Publiez votre établissement là où vos clients cherchent."
      highlights={AUTH_HIGHLIGHTS}
      wide
      footer={
        <>
          Déjà inscrit ?{' '}
          <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            Se connecter
          </Link>
        </>
      }
    >
      <StepIndicator current={step} />

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            {step === 1 ? (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="reg-firstName">Prénom</Label>
                    <Input
                      id="reg-firstName"
                      autoComplete="given-name"
                      placeholder="Amina"
                      value={form.firstName}
                      onChange={(event) => update('firstName', event.target.value)}
                      className="min-h-11"
                      disabled={submitting}
                      aria-invalid={Boolean(errors.firstName)}
                      required
                    />
                    <FieldError message={errors.firstName} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reg-lastName">Nom</Label>
                    <Input
                      id="reg-lastName"
                      autoComplete="family-name"
                      placeholder="Diallo"
                      value={form.lastName}
                      onChange={(event) => update('lastName', event.target.value)}
                      className="min-h-11"
                      disabled={submitting}
                      aria-invalid={Boolean(errors.lastName)}
                      required
                    />
                    <FieldError message={errors.lastName} />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-username">Nom d’utilisateur</Label>
                  <Input
                    id="reg-username"
                    autoComplete="username"
                    placeholder="amina_diallo"
                    value={form.username}
                    onChange={(event) => update('username', event.target.value)}
                    className="min-h-11"
                    disabled={submitting}
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby="reg-username-hint"
                    required
                  />
                  <p id="reg-username-hint" className="text-xs leading-relaxed text-muted-foreground">
                    3 à 20 caractères : lettres, chiffres et tiret bas (_) uniquement.
                  </p>
                  <FieldError message={errors.username} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-city">Ville</Label>
                  <Select value={form.city} onValueChange={(value) => update('city', value)} disabled={citiesLoading || submitting}>
                    <SelectTrigger id="reg-city" className="min-h-11" aria-invalid={Boolean(errors.city)}>
                      <SelectValue placeholder={citiesLoading ? 'Chargement des villes…' : 'Sélectionnez votre ville'} />
                    </SelectTrigger>
                    <SelectContent>
                      {cities.map((city) => (
                        <SelectItem key={city.id} value={city.name}>
                          {city.country ? `${city.name} · ${city.country}` : city.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError message={errors.city} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-phone">Téléphone</Label>
                  <Input
                    id="reg-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+242 06 000 00 00"
                    value={form.phone}
                    onChange={(event) => update('phone', event.target.value)}
                    className="min-h-11"
                    disabled={submitting}
                    aria-invalid={Boolean(errors.phone)}
                    required
                  />
                  <FieldError message={errors.phone} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-email">Adresse e-mail</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="vous@etablissement.com"
                    value={form.email}
                    onChange={(event) => update('email', event.target.value)}
                    className="min-h-11"
                    disabled={submitting}
                    aria-invalid={Boolean(errors.email)}
                    required
                  />
                  <FieldError message={errors.email} />
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium leading-none">Type de compte</legend>
                  <RadioGroup
                    value={form.accountType}
                    onValueChange={(value) => update('accountType', value as AccountType)}
                    className="grid grid-cols-2 gap-2"
                    disabled={submitting}
                  >
                    {ACCOUNT_TYPES.map((type) => {
                      const Icon = TYPE_ICONS[type.value];
                      const active = form.accountType === type.value;
                      return (
                        <label
                          key={type.value}
                          htmlFor={`account-${type.value}`}
                          className={cn(
                            'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border p-3 transition-colors',
                            active
                              ? 'border-primary bg-card ring-1 ring-primary'
                              : 'border-border bg-card hover:bg-muted',
                          )}
                        >
                          <RadioGroupItem value={type.value} id={`account-${type.value}`} />
                          <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <span className="min-w-0 text-sm font-medium leading-tight">{type.label}</span>
                        </label>
                      );
                    })}
                  </RadioGroup>
                  <FieldError message={errors.accountType} />
                </fieldset>

                <div className="space-y-2">
                  <Label htmlFor="reg-password">Mot de passe</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Créez un mot de passe solide"
                    value={form.password}
                    onChange={(event) => update('password', event.target.value)}
                    className="min-h-11"
                    disabled={submitting}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby="reg-password-rules"
                    required
                  />
                  <ul id="reg-password-rules" className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1">
                    {checks.map((check) => (
                      <li
                        key={check.label}
                        className={cn(
                          'flex items-center gap-1.5 text-xs',
                          check.ok ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {check.ok ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        ) : (
                          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="min-w-0">{check.label}</span>
                      </li>
                    ))}
                  </ul>
                  <FieldError message={errors.password} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-confirmPassword">Confirmation du mot de passe</Label>
                  <Input
                    id="reg-confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Saisissez à nouveau le mot de passe"
                    value={form.confirmPassword}
                    onChange={(event) => update('confirmPassword', event.target.value)}
                    className="min-h-11"
                    disabled={submitting}
                    aria-invalid={Boolean(errors.confirmPassword)}
                    required
                  />
                  <FieldError message={errors.confirmPassword} />
                </div>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="reg-secretQuestion">Question secrète</Label>
                  <Select
                    value={form.secretQuestion}
                    onValueChange={(value) => update('secretQuestion', value)}
                    disabled={submitting}
                  >
                    <SelectTrigger id="reg-secretQuestion" className="min-h-11" aria-invalid={Boolean(errors.secretQuestion)}>
                      <SelectValue placeholder="Choisissez une question" />
                    </SelectTrigger>
                    <SelectContent>
                      {SECRET_QUESTIONS.map((question) => (
                        <SelectItem key={question} value={question}>
                          {question}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError message={errors.secretQuestion} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-secretAnswer">Réponse secrète</Label>
                  <Input
                    id="reg-secretAnswer"
                    autoComplete="off"
                    placeholder="Votre réponse"
                    value={form.secretAnswer}
                    onChange={(event) => update('secretAnswer', event.target.value)}
                    className="min-h-11"
                    disabled={submitting}
                    aria-invalid={Boolean(errors.secretAnswer)}
                    required
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Elle sera demandée par le support pour vérifier votre identité.
                  </p>
                  <FieldError message={errors.secretAnswer} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-secretPhrase">Phrase secrète</Label>
                  <Input
                    id="reg-secretPhrase"
                    autoComplete="off"
                    placeholder="Une phrase facile à retenir pour vous"
                    value={form.secretPhrase}
                    onChange={(event) => update('secretPhrase', event.target.value)}
                    className="min-h-11"
                    disabled={submitting}
                    aria-invalid={Boolean(errors.secretPhrase)}
                    required
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    6 caractères minimum. Ne la partagez avec personne.
                  </p>
                  <FieldError message={errors.secretPhrase} />
                </div>

                <div className="space-y-3 rounded-lg border border-border bg-muted p-3">
                  <div className="flex items-start gap-2.5">
                    <Checkbox
                      id="reg-terms"
                      checked={form.acceptTerms}
                      onCheckedChange={(checked) => update('acceptTerms', checked === true)}
                      disabled={submitting}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 space-y-1">
                      <Label htmlFor="reg-terms" className="text-sm font-normal leading-snug">
                        J’accepte les conditions générales
                      </Label>
                      <Link
                        to="/legal"
                        className="block text-xs font-medium text-primary underline-offset-4 hover:underline"
                      >
                        Lire les conditions générales
                      </Link>
                      <FieldError message={errors.acceptTerms} />
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Checkbox
                      id="reg-privacy"
                      checked={form.acceptPrivacy}
                      onCheckedChange={(checked) => update('acceptPrivacy', checked === true)}
                      disabled={submitting}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 space-y-1">
                      <Label htmlFor="reg-privacy" className="text-sm font-normal leading-snug">
                        J’accepte la politique de confidentialité
                      </Label>
                      <Link
                        to="/legal#privacy"
                        className="block text-xs font-medium text-primary underline-offset-4 hover:underline"
                      >
                        Lire la politique de confidentialité
                      </Link>
                      <FieldError message={errors.acceptPrivacy} />
                    </div>
                  </div>
                </div>
              </>
            ) : null}

            {submitError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="flex items-center gap-3 pt-1">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={goBack}
                  className="min-h-11"
                  disabled={submitting}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Retour
                </Button>
              ) : null}

              {step < STEPS.length ? (
                <Button type="button" onClick={goNext} className="min-h-11 flex-1">
                  Continuer
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button type="submit" className="min-h-11 flex-1" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Création du compte…
                    </>
                  ) : (
                    <>
                      Créer mon compte
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </form>

    </AuthShell>
  );
}
