import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CreditCard,
  Gift,
  History,
  Home,
  Info,
  KeyRound,
  Loader2,
  Palette,
  RefreshCw,
  Save,
  Scale,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import {
  fetchAdminLogs,
  fetchAllSubscriptions,
  fetchPlatformSettings,
  fetchTrialSettings,
  logAdminAction,
  updatePlatformSetting,
  updateTrialSettings,
} from '@/services/api';
import { formatDateTime } from '@/lib/format';
import type { Json } from '@/types/database.types';
import type { AdminLog } from '@/types/types';

const ACTION_LABEL: Record<string, string> = {
  'listing.approved': 'Annonce validée',
  'listing.rejected': 'Annonce rejetée',
  'listing.suspended': 'Annonce suspendue',
  'listing.deleted': 'Annonce supprimée',
  'listing.sponsorship_changed': 'Sponsorisation modifiée',
  'user.updated': 'Profil modifié',
  'user.suspended': 'Compte suspendu',
  'user.reactivated': 'Compte réactivé',
  'plan.created': 'Formule créée',
  'plan.updated': 'Formule modifiée',
  'subscription.free_period_granted': 'Période gratuite accordée',
  'subscription.suspended': 'Abonnement suspendu',
  'city.created': 'Ville ajoutée',
  'city.deleted': 'Ville supprimée',
  'district.created': 'Quartier ajouté',
  'district.deleted': 'Quartier supprimé',
  'settings.identity_updated': 'Identité mise à jour',
  'settings.home_updated': "Page d'accueil mise à jour",
  'settings.payment_updated': 'Paramètres de paiement mis à jour',
  'settings.trial_updated': 'Essai gratuit mis à jour',
  'settings.legal_updated': 'Documents légaux mis à jour',
};

function asString(value: Json | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

interface IdentityForm {
  site_name: string;
  tagline: string;
  logo_url: string;
  primary_color: string;
  support_email: string;
  support_phone: string;
}

interface HomeForm {
  hero_title: string;
  hero_subtitle: string;
  banner_url: string;
}

interface PaymentForm {
  maps_api_key: string;
  chariow_checkout_url: string;
  trial_days: string;
}

interface LegalForm {
  terms: string;
  privacy: string;
}

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingTab, setSavingTab] = useState<string | null>(null);

  const [identity, setIdentity] = useState<IdentityForm>({
    site_name: '',
    tagline: '',
    logo_url: '',
    primary_color: '#0f766e',
    support_email: '',
    support_phone: '',
  });
  const [home, setHome] = useState<HomeForm>({ hero_title: '', hero_subtitle: '', banner_url: '' });
  const [payment, setPayment] = useState<PaymentForm>({
    maps_api_key: '',
    chariow_checkout_url: '',
    trial_days: '14',
  });
  const [legal, setLegal] = useState<LegalForm>({ terms: '', privacy: '' });
  const [hasMapsKey, setHasMapsKey] = useState(false);

  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [adminNames, setAdminNames] = useState<Map<string, string>>(new Map());
  const [logsLoading, setLogsLoading] = useState(true);

  const [trialEnabled, setTrialEnabled] = useState(true);
  const [trialDays, setTrialDays] = useState('7');
  const [trialLoading, setTrialLoading] = useState(true);
  const [trialSaving, setTrialSaving] = useState(false);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [trialSummary, setTrialSummary] = useState<{ trials: number; total: number } | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const settings = await fetchPlatformSettings();
      setIdentity({
        site_name: asString(settings.site_name),
        tagline: asString(settings.tagline),
        logo_url: asString(settings.logo_url),
        primary_color: asString(settings.primary_color) || '#0f766e',
        support_email: asString(settings.support_email),
        support_phone: asString(settings.support_phone),
      });
      setHome({
        hero_title: asString(settings.hero_title),
        hero_subtitle: asString(settings.hero_subtitle),
        banner_url: asString(settings.banner_url),
      });
      setPayment({
        maps_api_key: '',
        chariow_checkout_url: asString(settings.chariow_checkout_url),
        trial_days: asString(settings.trial_days) || '14',
      });
      setLegal({
        terms: asString(settings.terms),
        privacy: asString(settings.privacy),
      });
      setHasMapsKey(Boolean(asString(settings.maps_api_key)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const rows = await fetchAdminLogs();
      const list = Array.isArray(rows) ? rows.slice(0, 30) : [];
      setLogs(list);

      const adminIds = Array.from(
        new Set(list.map((row) => row.admin_id).filter((value): value is string => Boolean(value))),
      );
      if (adminIds.length) {
        const { data, error: profileError } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, email')
          .in('id', adminIds);
        if (profileError) throw profileError;
        const map = new Map<string, string>();
        (Array.isArray(data) ? data : []).forEach((profile) => {
          const name = `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim();
          map.set(profile.id, name || profile.email || 'Administrateur');
        });
        setAdminNames(map);
      } else {
        setAdminNames(new Map());
      }
    } catch (err) {
      toast.error(`Journal d'audit indisponible : ${(err as Error).message}`);
    } finally {
      setLogsLoading(false);
    }
  }, []);

  const loadTrial = useCallback(async () => {
    setTrialLoading(true);
    setTrialError(null);
    try {
      const settings = await fetchTrialSettings();
      setTrialEnabled(settings.enabled);
      setTrialDays(String(settings.days));
    } catch (err) {
      setTrialError((err as Error).message);
    } finally {
      setTrialLoading(false);
    }
  }, []);

  const loadTrialSummary = useCallback(async () => {
    try {
      const rows = await fetchAllSubscriptions();
      const list = Array.isArray(rows) ? rows : [];
      const now = Date.now();
      const trials = list.filter(
        (row) => row.status === 'trial' && new Date(row.expires_at).getTime() > now,
      ).length;
      setTrialSummary({ trials, total: list.length });
    } catch {
      setTrialSummary(null);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
    void loadLogs();
    void loadTrial();
    void loadTrialSummary();
  }, [loadSettings, loadLogs, loadTrial, loadTrialSummary]);

  const logAction = useCallback(
    async (action: string, details: Json) => {
      if (!user?.id) return;
      await logAdminAction({
        adminId: user.id,
        action,
        targetType: 'platform_settings',
        targetId: undefined,
        details,
      });
    },
    [user],
  );

  const saveIdentity = async () => {
    setSavingTab('identity');
    try {
      await Promise.all([
        updatePlatformSetting('site_name', identity.site_name.trim()),
        updatePlatformSetting('tagline', identity.tagline.trim()),
        updatePlatformSetting('logo_url', identity.logo_url.trim()),
        updatePlatformSetting('primary_color', identity.primary_color.trim()),
        updatePlatformSetting('support_email', identity.support_email.trim()),
        updatePlatformSetting('support_phone', identity.support_phone.trim()),
      ]);
      await logAction('settings.identity_updated', {
        site_name: identity.site_name.trim(),
        support_email: identity.support_email.trim(),
      });
      toast.success('Identité de la plateforme enregistrée.');
      await loadLogs();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingTab(null);
    }
  };

  const saveHome = async () => {
    setSavingTab('home');
    try {
      await Promise.all([
        updatePlatformSetting('hero_title', home.hero_title.trim()),
        updatePlatformSetting('hero_subtitle', home.hero_subtitle.trim()),
        updatePlatformSetting('banner_url', home.banner_url.trim()),
      ]);
      await logAction('settings.home_updated', { hero_title: home.hero_title.trim() });
      toast.success("Page d'accueil mise à jour.");
      await loadLogs();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingTab(null);
    }
  };

  const savePayment = async () => {
    const trialDays = Number(payment.trial_days);
    if (!Number.isFinite(trialDays) || trialDays < 0) {
      toast.error("Le nombre de jours d'essai doit être un nombre positif.");
      return;
    }
    setSavingTab('payment');
    try {
      const tasks: Promise<void>[] = [
        updatePlatformSetting('chariow_checkout_url', payment.chariow_checkout_url.trim()),
        updatePlatformSetting('trial_days', trialDays),
      ];
      const newKey = payment.maps_api_key.trim();
      if (newKey) tasks.push(updatePlatformSetting('maps_api_key', newKey));
      await Promise.all(tasks);
      await logAction('settings.payment_updated', {
        chariow_checkout_url: payment.chariow_checkout_url.trim(),
        trial_days: trialDays,
        maps_api_key_updated: Boolean(newKey),
      });
      if (newKey) {
        setHasMapsKey(true);
        setPayment((form) => ({ ...form, maps_api_key: '' }));
      }
      toast.success('Paramètres de paiement enregistrés.');
      await loadLogs();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingTab(null);
    }
  };

  const saveLegal = async () => {
    setSavingTab('legal');
    try {
      await Promise.all([
        updatePlatformSetting('terms', legal.terms),
        updatePlatformSetting('privacy', legal.privacy),
      ]);
      await logAction('settings.legal_updated', {
        terms_length: legal.terms.length,
        privacy_length: legal.privacy.length,
      });
      toast.success('Documents légaux enregistrés.');
      await loadLogs();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingTab(null);
    }
  };

  const saveTrial = async () => {
    const days = Number(trialDays);
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      toast.error("La durée de l'essai doit être comprise entre 1 et 365 jours.");
      return;
    }
    const safeDays = Math.round(days);
    setTrialSaving(true);
    setTrialError(null);
    try {
      await updateTrialSettings(trialEnabled, safeDays);
      await logAction('settings.trial_updated', { trial_enabled: trialEnabled, trial_days: safeDays });
      setTrialDays(String(safeDays));
      toast.success("Paramètres de l'essai gratuit enregistrés.");
      await Promise.all([loadLogs(), loadTrialSummary()]);
    } catch (err) {
      const message = (err as Error).message;
      setTrialError(message);
      toast.error(`Enregistrement impossible : ${message}`);
    } finally {
      setTrialSaving(false);
    }
  };

  const colorValue = useMemo(
    () => (/^#[0-9a-fA-F]{6}$/.test(identity.primary_color) ? identity.primary_color : '#0f766e'),
    [identity.primary_color],
  );

  const trialDaysNumber = Number(trialDays);
  const safeTrialDays =
    Number.isFinite(trialDaysNumber) && trialDaysNumber >= 1 ? Math.min(Math.round(trialDaysNumber), 365) : 7;

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Paramètres de la plateforme</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Configurez l'identité du site, la page d'accueil, les moyens de paiement et les documents légaux.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge className="bg-primary/12 text-primary">
            <ShieldCheck className="mr-1 h-3 w-3" />
            Accès super administrateur
          </Badge>
          <Button variant="outline" onClick={() => void loadSettings()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Recharger
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger les paramètres.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void loadSettings()}>
            Réessayer
          </Button>
        </div>
      )}

      <Tabs defaultValue="identity">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="identity" className="shrink-0">
            <Building2 className="mr-1.5 h-3.5 w-3.5" />
            Identité
          </TabsTrigger>
          <TabsTrigger value="home" className="shrink-0">
            <Home className="mr-1.5 h-3.5 w-3.5" />
            Page d'accueil
          </TabsTrigger>
          <TabsTrigger value="payment" className="shrink-0">
            <CreditCard className="mr-1.5 h-3.5 w-3.5" />
            Cartes & paiement
          </TabsTrigger>
          <TabsTrigger value="legal" className="shrink-0">
            <Scale className="mr-1.5 h-3.5 w-3.5" />
            Légal
          </TabsTrigger>
        </TabsList>

        <TabsContent value="identity" className="mt-3">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Identité de la plateforme</CardTitle>
              <CardDescription className="text-pretty">
                Ces informations apparaissent dans l'en-tête, le pied de page et les e-mails transactionnels.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="site-name">Nom du site</Label>
                  <Input
                    id="site-name"
                    value={identity.site_name}
                    onChange={(event) => setIdentity((form) => ({ ...form, site_name: event.target.value }))}
                    placeholder="Mozice"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tagline">Accroche</Label>
                  <Input
                    id="tagline"
                    value={identity.tagline}
                    onChange={(event) => setIdentity((form) => ({ ...form, tagline: event.target.value }))}
                    placeholder="Hôtels, appartements, restaurants et voitures"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="logo-url">URL du logo</Label>
                <Input
                  id="logo-url"
                  value={identity.logo_url}
                  onChange={(event) => setIdentity((form) => ({ ...form, logo_url: event.target.value }))}
                  placeholder="https://…"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="primary-color">Couleur principale</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="primary-color-picker"
                    type="color"
                    value={colorValue}
                    onChange={(event) => setIdentity((form) => ({ ...form, primary_color: event.target.value }))}
                    className="h-10 w-14 shrink-0 cursor-pointer rounded-md border border-border bg-background p-1"
                    aria-label="Sélecteur de couleur"
                  />
                  <Input
                    id="primary-color"
                    value={identity.primary_color}
                    onChange={(event) => setIdentity((form) => ({ ...form, primary_color: event.target.value }))}
                    placeholder="#0f766e"
                    className="font-mono"
                  />
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border"
                    style={{ backgroundColor: colorValue }}
                    aria-hidden="true"
                  >
                    <Palette className="h-4 w-4 text-primary-foreground" />
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">Format hexadécimal attendu : #RRGGBB.</p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="support-email">E-mail de support</Label>
                  <Input
                    id="support-email"
                    type="email"
                    value={identity.support_email}
                    onChange={(event) => setIdentity((form) => ({ ...form, support_email: event.target.value }))}
                    placeholder="support@mozice.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="support-phone">Téléphone de support</Label>
                  <Input
                    id="support-phone"
                    value={identity.support_phone}
                    onChange={(event) => setIdentity((form) => ({ ...form, support_phone: event.target.value }))}
                    placeholder="+242 06 000 00 00"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button disabled={savingTab === 'identity'} onClick={() => void saveIdentity()}>
                  <Save className="mr-2 h-4 w-4" />
                  {savingTab === 'identity' ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="home" className="mt-3">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Page d'accueil</CardTitle>
              <CardDescription className="text-pretty">
                Textes et visuel de la bannière principale affichée aux visiteurs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="hero-title">Titre principal</Label>
                <Input
                  id="hero-title"
                  value={home.hero_title}
                  onChange={(event) => setHome((form) => ({ ...form, hero_title: event.target.value }))}
                  placeholder="Trouvez le meilleur de Brazzaville"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hero-subtitle">Sous-titre</Label>
                <Textarea
                  id="hero-subtitle"
                  value={home.hero_subtitle}
                  onChange={(event) => setHome((form) => ({ ...form, hero_subtitle: event.target.value }))}
                  placeholder="Hôtels, appartements, restaurants et location de voitures en un seul endroit."
                  rows={3}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="banner-url">URL de la bannière</Label>
                <Input
                  id="banner-url"
                  value={home.banner_url}
                  onChange={(event) => setHome((form) => ({ ...form, banner_url: event.target.value }))}
                  placeholder="https://…"
                />
              </div>
              <div className="flex justify-end">
                <Button disabled={savingTab === 'home'} onClick={() => void saveHome()}>
                  <Save className="mr-2 h-4 w-4" />
                  {savingTab === 'home' ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payment" className="mt-3">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Cartes & paiement</CardTitle>
              <CardDescription className="text-pretty">
                Clés d'intégration et paramètres de facturation utilisés par la plateforme.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="maps-api-key">Clé API Google Maps</Label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="maps-api-key"
                    type="password"
                    autoComplete="new-password"
                    value={payment.maps_api_key}
                    onChange={(event) => setPayment((form) => ({ ...form, maps_api_key: event.target.value }))}
                    placeholder={hasMapsKey ? 'Clé enregistrée — saisir une nouvelle valeur' : 'Aucune clé enregistrée'}
                    className="pl-9 font-mono"
                  />
                </div>
                <p className="text-[11px] text-pretty text-muted-foreground">
                  Clé stockée côté serveur : la valeur existante n'est jamais affichée en clair. Laissez le champ vide
                  pour la conserver.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="chariow-url">URL de paiement Chariow</Label>
                <Input
                  id="chariow-url"
                  value={payment.chariow_checkout_url}
                  onChange={(event) =>
                    setPayment((form) => ({ ...form, chariow_checkout_url: event.target.value }))
                  }
                  placeholder="https://checkout.chariow.com/…"
                />
              </div>
              <div className="space-y-1.5 md:max-w-xs">
                <Label htmlFor="trial-days">Jours d'essai gratuit</Label>
                <Input
                  id="trial-days"
                  type="number"
                  min="0"
                  value={payment.trial_days}
                  onChange={(event) => setPayment((form) => ({ ...form, trial_days: event.target.value }))}
                />
                <p className="text-[11px] text-pretty text-muted-foreground">
                  Durée appliquée par défaut aux nouveaux comptes professionnels. La gestion complète (activation,
                  durée et suivi) se trouve dans la carte « Période d'essai gratuit » plus bas.
                </p>
              </div>
              <div className="flex justify-end">
                <Button disabled={savingTab === 'payment'} onClick={() => void savePayment()}>
                  <Save className="mr-2 h-4 w-4" />
                  {savingTab === 'payment' ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="legal" className="mt-3">
          <Card className="min-w-0 border-border shadow-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Documents légaux</CardTitle>
              <CardDescription className="text-pretty">
                Ces textes sont affichés sur les pages Conditions d'utilisation et Politique de confidentialité.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="terms">Conditions d'utilisation</Label>
                <Textarea
                  id="terms"
                  value={legal.terms}
                  onChange={(event) => setLegal((form) => ({ ...form, terms: event.target.value }))}
                  placeholder="Rédigez ici les conditions générales d'utilisation de la plateforme…"
                  rows={10}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="privacy">Politique de confidentialité</Label>
                <Textarea
                  id="privacy"
                  value={legal.privacy}
                  onChange={(event) => setLegal((form) => ({ ...form, privacy: event.target.value }))}
                  placeholder="Rédigez ici la politique de confidentialité et de traitement des données…"
                  rows={10}
                />
              </div>
              <div className="flex justify-end">
                <Button disabled={savingTab === 'legal'} onClick={() => void saveLegal()}>
                  <Save className="mr-2 h-4 w-4" />
                  {savingTab === 'legal' ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Gift className="h-4 w-4 text-primary" />
            Période d'essai gratuit
          </CardTitle>
          <CardDescription className="text-pretty">
            Offrez un accès gratuit temporaire aux nouveaux comptes professionnels.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {trialLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-11 w-full md:max-w-xs" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
                <div className="min-w-0">
                  <Label htmlFor="trial-enabled" className="text-sm font-medium">
                    Activer la période d'essai gratuit
                  </Label>
                  <p className="mt-1 text-[11px] text-pretty text-muted-foreground">
                    Un abonnement d'essai est créé automatiquement à l'inscription d'un professionnel.
                  </p>
                </div>
                <Switch
                  id="trial-enabled"
                  checked={trialEnabled}
                  onCheckedChange={setTrialEnabled}
                  aria-label="Activer la période d'essai gratuit"
                />
              </div>

              <div className="space-y-1.5 md:max-w-xs">
                <Label htmlFor="trial-duration">Durée de l'essai (jours)</Label>
                <Input
                  id="trial-duration"
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  inputMode="numeric"
                  value={trialDays}
                  disabled={!trialEnabled}
                  onChange={(event) => setTrialDays(event.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">Entre 1 et 365 jours.</p>
              </div>

              <div className="rounded-md border border-border bg-muted/40 p-3">
                <p className="text-sm font-medium text-pretty">
                  {trialEnabled
                    ? `Les nouveaux professionnels bénéficient de ${safeTrialDays} jours d'essai gratuit.`
                    : 'Aucun essai gratuit : les nouveaux comptes doivent souscrire un abonnement.'}
                </p>
              </div>

              <div className="flex gap-2 rounded-md border border-border bg-muted/30 p-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 space-y-1 text-[11px] text-pretty text-muted-foreground">
                  <p>
                    La modification s'applique aux nouveaux comptes professionnels créés après l'enregistrement.
                  </p>
                  <p>
                    L'expiration est traitée automatiquement chaque jour par le système : le professionnel est
                    notifié et la visibilité de ses annonces est suspendue.
                  </p>
                </div>
              </div>

              {trialSummary && (
                <div className="flex items-center gap-2 rounded-md border border-border p-3 text-xs text-muted-foreground">
                  <Users className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-pretty">
                    {trialSummary.trials} essai(s) en cours sur {trialSummary.total} abonnement(s) enregistré(s).
                  </span>
                </div>
              )}

              {trialError && <p className="text-xs text-destructive">{trialError}</p>}

              <div className="flex justify-end">
                <Button className="min-h-11" disabled={trialSaving} onClick={() => void saveTrial()}>
                  {trialSaving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  {trialSaving ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="min-w-0 border-border shadow-card">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-primary" />
              Journal d'audit
            </CardTitle>
            <CardDescription className="mt-1 text-pretty">
              Les 30 dernières actions administratives enregistrées.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" className="shrink-0" disabled={logsLoading} onClick={() => void loadLogs()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Actualiser
          </Button>
        </CardHeader>
        <CardContent className="min-w-0 p-0 pb-2">
          {logsLoading ? (
            <div className="space-y-2 px-4 pb-4">
              {[0, 1, 2, 3].map((key) => (
                <Skeleton key={key} className="h-10 w-full" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyState
                title="Aucune action enregistrée"
                description="Les actions de modération et de configuration apparaîtront ici."
                icon={History}
              />
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Action</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Cible</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Administrateur</th>
                    <th className="whitespace-nowrap px-4 py-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-2">
                        <span className="font-medium">{ACTION_LABEL[log.action] ?? log.action}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                        {log.target_type ?? '—'}
                        {log.target_id ? ` · ${log.target_id.slice(0, 8)}` : ''}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                        {log.admin_id ? adminNames.get(log.admin_id) ?? 'Administrateur' : 'Système'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                        {formatDateTime(log.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
