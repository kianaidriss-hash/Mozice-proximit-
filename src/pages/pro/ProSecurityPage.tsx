import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, Lock, LogOut, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { formatDateTime } from '@/lib/format';

export default function ProSecurityPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [lastSignIn, setLastSignIn] = useState<string | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (active) setLastSignIn(data.user?.last_sign_in_at ?? null);
      })
      .catch(() => {
        if (active) setLastSignIn(null);
      })
      .finally(() => {
        if (active) setLoadingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChangePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!currentPassword) nextErrors.current = 'Saisissez votre mot de passe actuel.';
    if (newPassword.length < 8) nextErrors.next = 'Le nouveau mot de passe doit contenir au moins 8 caractères.';
    if (newPassword && newPassword === currentPassword) {
      nextErrors.next = 'Le nouveau mot de passe doit être différent de l’actuel.';
    }
    if (confirmPassword !== newPassword) nextErrors.confirm = 'La confirmation ne correspond pas au nouveau mot de passe.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const email = user?.email;
    if (!email) {
      toast.error('Adresse e-mail introuvable : reconnectez-vous puis réessayez.');
      return;
    }

    setSaving(true);
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
      if (verifyError) {
        setErrors({ current: 'Mot de passe actuel incorrect.' });
        toast.error('Mot de passe actuel incorrect.');
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Mot de passe mis à jour.');
    } catch (err) {
      toast.error(`Modification impossible : ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(`Déconnexion impossible : ${(err as Error).message}`);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Sécurité</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Protégez votre compte professionnel et gérez vos accès.
          </p>
        </div>
      </div>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4 text-primary" />
            Changer de mot de passe
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="security-current">Mot de passe actuel</Label>
              <Input
                id="security-current"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                aria-invalid={Boolean(errors.current)}
                className={errors.current ? 'border-destructive' : undefined}
              />
              {errors.current && <p className="text-xs text-destructive">{errors.current}</p>}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="security-new">Nouveau mot de passe</Label>
                <Input
                  id="security-new"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  aria-invalid={Boolean(errors.next)}
                  className={errors.next ? 'border-destructive' : undefined}
                />
                {errors.next && <p className="text-xs text-destructive">{errors.next}</p>}
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="security-confirm">Confirmer le nouveau mot de passe</Label>
                <Input
                  id="security-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  aria-invalid={Boolean(errors.confirm)}
                  className={errors.confirm ? 'border-destructive' : undefined}
                />
                {errors.confirm && <p className="text-xs text-destructive">{errors.confirm}</p>}
              </div>
            </div>
            <p className="text-[11px] text-pretty text-muted-foreground">
              Utilisez au moins 8 caractères, avec des majuscules, des chiffres et un caractère spécial.
            </p>
            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Lock className="mr-2 h-4 w-4" />}
                {saving ? 'Mise à jour…' : 'Mettre à jour le mot de passe'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Session en cours
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingSession ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-4 w-48" />
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="min-w-0 rounded-md border border-border p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Adresse e-mail</p>
                <p className="mt-1 truncate text-sm font-medium">{user?.email ?? '—'}</p>
              </div>
              <div className="min-w-0 rounded-md border border-border p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Dernière connexion</p>
                <p className="mt-1 text-sm font-medium">{formatDateTime(lastSignIn)}</p>
              </div>
            </div>
          )}
          <Separator />
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <p className="min-w-0 text-xs text-pretty text-muted-foreground">
              La déconnexion ferme la session ouverte sur cet appareil. Vos autres appareils restent connectés.
            </p>
            <Button variant="outline" className="shrink-0" disabled={signingOut} onClick={() => void handleSignOut()}>
              {signingOut ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
              {signingOut ? 'Déconnexion…' : 'Se déconnecter de cet appareil'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldQuestion className="h-4 w-4 text-primary" />
            Bonnes pratiques de sécurité
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-md border border-border p-3">
            <p className="text-sm font-medium">Protection contre les attaques par force brute</p>
            <p className="mt-1 text-xs text-pretty text-muted-foreground">
              Après 5 tentatives de connexion échouées, l'accès est bloqué pendant 15 minutes. Ce blocage protège votre
              compte contre les essais automatisés.
            </p>
          </div>
          <div className="rounded-md border border-border p-3">
            <p className="text-sm font-medium">Question et phrase secrètes</p>
            <p className="mt-1 text-xs text-pretty text-muted-foreground">
              Une question secrète et une phrase secrète ont été enregistrées lors de votre inscription. Elles sont
              utilisées uniquement par notre support pour vérifier votre identité en cas de perte d'accès. Leurs valeurs
              ne sont jamais affichées dans l'interface.
            </p>
          </div>
          <div className="rounded-md border border-border p-3">
            <p className="text-sm font-medium">Rôle administrateur</p>
            <p className="mt-1 text-xs text-pretty text-muted-foreground">
              Le rôle administrateur ne peut jamais être accordé depuis l'interface, y compris depuis cette page. Toute
              élévation de privilèges est effectuée exclusivement par l'équipe technique Mozice.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
