import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, Globe, Loader2, Mail, Save, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { fetchPlatformSettings, updateProfile } from '@/services/api';

const EMAIL_KEY = 'mozice_pro_notify_email';
const INAPP_KEY = 'mozice_pro_notify_inapp';

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
}

export default function ProSettingsPage() {
  const { user, profile, refreshProfile } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [inAppNotifications, setInAppNotifications] = useState(true);
  const [supportEmail, setSupportEmail] = useState('support@mozice.com');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dangerOpen, setDangerOpen] = useState(false);

  useEffect(() => {
    setFirstName(profile?.first_name ?? '');
    setLastName(profile?.last_name ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile?.first_name, profile?.last_name, profile?.phone]);

  useEffect(() => {
    setEmailNotifications(readFlag(EMAIL_KEY, true));
    setInAppNotifications(readFlag(INAPP_KEY, true));
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const settings = await fetchPlatformSettings();
      const email = settings.support_email;
      if (typeof email === 'string' && email.trim()) setSupportEmail(email.trim());
    } catch {
      // Le support reste joignable via l'adresse par défaut.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const persistFlag = (key: string, value: boolean) => {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      toast.error('Impossible d’enregistrer cette préférence sur cet appareil.');
    }
  };

  const handleSaveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    if (!firstName.trim() && !lastName.trim()) {
      toast.error('Renseignez au moins un prénom ou un nom.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile(user.id, {
        first_name: firstName.trim() || null,
        last_name: lastName.trim() || null,
        phone: phone.trim() || null,
      });
      await refreshProfile();
      toast.success('Informations personnelles mises à jour.');
    } catch (err) {
      toast.error(`Enregistrement impossible : ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Afrique/Brazzaville';

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Paramètres</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Gérez vos informations personnelles et vos préférences de notification.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button type="submit" form="pro-settings-form" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </div>

      <form id="pro-settings-form" onSubmit={handleSaveProfile}>
        <Card className="border-border shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <UserRound className="h-4 w-4 text-primary" />
              Informations personnelles
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="settings-first-name">Prénom</Label>
                <Input
                  id="settings-first-name"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  placeholder="Prénom"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="settings-last-name">Nom</Label>
                <Input
                  id="settings-last-name"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  placeholder="Nom"
                />
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="settings-phone">Téléphone</Label>
                <Input
                  id="settings-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+242 06 000 00 00"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="settings-email">Adresse e-mail</Label>
                <Input id="settings-email" value={profile?.email ?? user?.email ?? ''} readOnly disabled />
                <p className="text-[11px] text-muted-foreground">
                  L'adresse e-mail de connexion ne peut pas être modifiée depuis cette page.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4 text-primary" />
            Préférences de notification
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Notifications par e-mail</p>
              <p className="text-[11px] text-pretty text-muted-foreground">
                Recevez un résumé des nouveaux messages et avis par e-mail.
              </p>
            </div>
            <Switch
              checked={emailNotifications}
              onCheckedChange={(checked) => {
                setEmailNotifications(checked);
                persistFlag(EMAIL_KEY, checked);
                toast.success(checked ? 'Notifications e-mail activées.' : 'Notifications e-mail désactivées.');
              }}
              aria-label="Notifications par e-mail"
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Notifications dans l'application</p>
              <p className="text-[11px] text-pretty text-muted-foreground">
                Affichez les alertes dans votre espace professionnel Mozice.
              </p>
            </div>
            <Switch
              checked={inAppNotifications}
              onCheckedChange={(checked) => {
                setInAppNotifications(checked);
                persistFlag(INAPP_KEY, checked);
                toast.success(checked ? 'Notifications intégrées activées.' : 'Notifications intégrées désactivées.');
              }}
              aria-label="Notifications dans l'application"
            />
          </div>
          <p className="text-[11px] text-pretty text-muted-foreground">
            Ces préférences sont enregistrées sur cet appareil (stockage local du navigateur). Elles ne sont pas encore
            synchronisées sur votre compte.
          </p>
        </CardContent>
      </Card>

      <Card className="border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4 text-primary" />
            Langue et fuseau horaire
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label>Langue de l'interface</Label>
            <div className="flex h-9 items-center rounded-md border border-border bg-muted px-3 text-sm text-muted-foreground">
              Français
            </div>
            <p className="text-[11px] text-muted-foreground">Mozice est actuellement disponible en français uniquement.</p>
          </div>
          <div className="min-w-0 space-y-2">
            <Label>Fuseau horaire</Label>
            <div className="flex h-9 items-center rounded-md border border-border bg-muted px-3 text-sm text-muted-foreground">
              {timeZone}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Déterminé automatiquement à partir de votre appareil.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-destructive/30 shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <AlertTriangle className="h-4 w-4" />
            Zone de danger
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-pretty text-muted-foreground">
            La désactivation de votre compte professionnel masque vos annonces et suspend votre abonnement. Cette
            opération doit être confirmée par notre équipe afin de protéger vos données.
          </p>
          <Button variant="outline" className="border-destructive/40 text-destructive" onClick={() => setDangerOpen(true)}>
            Désactiver mon compte
          </Button>
        </CardContent>
      </Card>

      <AlertDialog open={dangerOpen} onOpenChange={setDangerOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Demander la désactivation de mon compte</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              Pour des raisons de sécurité, la désactivation ne peut pas être effectuée directement depuis cette page.
              Envoyez votre demande à notre support depuis l'adresse e-mail de votre compte : nous vérifierons votre
              identité puis désactiverons votre espace sous 48 heures ouvrées. Vos annonces seront masquées et vos
              données conservées pendant la durée légale.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 md:flex-row">
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction asChild>
              <a
                href={`mailto:${supportEmail}?subject=${encodeURIComponent('Demande de désactivation de compte')}&body=${encodeURIComponent(
                  `Bonjour,\n\nJe souhaite désactiver mon compte professionnel Mozice.\nCompte : ${profile?.email ?? user?.email ?? ''}\n\nMerci.`,
                )}`}
              >
                <Mail className="mr-2 h-4 w-4" />
                Écrire au support
              </a>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
