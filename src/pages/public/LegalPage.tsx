import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FileText, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchPlatformSettings } from '@/services/api';

const FALLBACK_TERMS = `Mozice met en relation les voyageurs et les professionnels du tourisme : hôtels, appartements, restaurants et location de voitures.

## Objet du service
La plateforme permet de consulter des annonces publiées par des professionnels, de les contacter et de réserver directement auprès d’eux. Mozice n’est pas partie aux contrats conclus entre un client et un professionnel.

## Comptes et annonces
Chaque professionnel est responsable de l’exactitude des informations publiées : tarifs, disponibilités, photos et adresse. Les annonces sont modérées avant publication et peuvent être suspendues en cas de manquement aux règles de la plateforme.

## Réservations et paiements
Les réservations et les paiements sont conclus directement avec le professionnel. Les conditions d’annulation et de remboursement sont précisées par chaque établissement.

## Responsabilités
Mozice met tout en œuvre pour assurer la disponibilité du service, sans garantie d’absence d’interruption. L’utilisation de la plateforme se fait sous la responsabilité de l’utilisateur.

## Droit applicable
Les présentes conditions sont régies par le droit congolais. Tout litige relève des tribunaux compétents de Brazzaville.`;

const FALLBACK_PRIVACY = `Mozice accorde une grande importance à la protection de vos données personnelles.

## Données collectées
Nous collectons les informations nécessaires à la création de votre compte : nom, prénom, adresse e-mail, numéro de téléphone et ville. Les professionnels renseignent également les informations de leur établissement.

## Utilisation des données
Vos données servent à gérer votre compte, à afficher les annonces pertinentes, à faciliter la mise en relation avec les professionnels et à vous envoyer les notifications liées à votre activité.

## Partage des données
Vos coordonnées ne sont transmises à un professionnel que lorsque vous le contactez volontairement depuis une annonce. Nous ne vendons jamais vos données à des tiers.

## Conservation et sécurité
Les données sont conservées pendant la durée de vie de votre compte et protégées par des mesures techniques et organisationnelles adaptées. Les mots de passe ne sont jamais stockés en clair.

## Vos droits
Vous pouvez à tout moment consulter, corriger ou supprimer vos données depuis les paramètres de votre compte, ou en écrivant à notre équipe depuis la page de contact.`;

function toText(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) return value;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const candidate = record.content ?? record.text ?? record.value;
    if (typeof candidate === 'string' && candidate.trim()) return candidate;
  }
  return fallback;
}

function LegalContent({ content }: { content: string }) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
    <div className="mt-4 space-y-3">
      {blocks.map((block, index) => {
        if (block.startsWith('## ')) {
          return (
            <h3 key={index} className="pt-2 text-sm font-semibold md:text-base">
              {block.replace(/^##\s+/, '')}
            </h3>
          );
        }
        if (block.startsWith('- ')) {
          const items = block
            .split('\n')
            .map((line) => line.replace(/^-\s+/, '').trim())
            .filter(Boolean);
          return (
            <ul key={index} className="list-disc space-y-1 pl-5 text-sm text-pretty text-muted-foreground">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} className="text-sm leading-relaxed text-pretty text-muted-foreground">
            {block}
          </p>
        );
      })}
    </div>
  );
}

export default function LegalPage() {
  const { hash } = useLocation();
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPlatformSettings();
      setSettings(data as Record<string, unknown>);
    } catch (loadError) {
      setSettings(null);
      setError((loadError as Error).message || 'Le chargement des textes officiels a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (loading || !hash) return;
    const target = document.getElementById(hash.replace('#', ''));
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash, loading]);

  const terms = toText(settings?.terms, FALLBACK_TERMS);
  const privacy = toText(settings?.privacy, FALLBACK_PRIVACY);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-6 md:py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">Informations légales</p>
      <h1 className="mt-1 text-xl font-bold text-balance md:text-3xl">Mentions légales</h1>
      <p className="mt-2 text-sm text-pretty text-muted-foreground">
        Retrouvez les conditions générales d’utilisation de Mozice et notre politique de confidentialité.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm" className="min-h-12 gap-2 md:min-h-9">
          <Link to="/legal#terms">
            <FileText className="h-4 w-4" />
            Conditions générales
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="min-h-12 gap-2 md:min-h-9">
          <Link to="/legal#privacy">
            <ShieldCheck className="h-4 w-4" />
            Politique de confidentialité
          </Link>
        </Button>
      </div>

      {error && (
        <div className="mt-4 flex flex-col items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-pretty">
            Les textes officiels n’ont pas pu être chargés. Une version de référence est affichée ci-dessous.
          </p>
          <Button variant="outline" onClick={() => void load()} className="shrink-0">
            Réessayer
          </Button>
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-3 rounded-lg border border-border bg-card p-5 shadow-card md:p-8">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-10/12" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-9/12" />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <section
            id="terms"
            className="scroll-mt-24 rounded-lg border border-border bg-card p-5 shadow-card md:p-8"
          >
            <h2 className="text-lg font-bold text-balance md:text-2xl">Conditions générales d’utilisation</h2>
            <LegalContent content={terms} />
          </section>

          <section
            id="privacy"
            className="scroll-mt-24 rounded-lg border border-border bg-card p-5 shadow-card md:p-8"
          >
            <h2 className="text-lg font-bold text-balance md:text-2xl">Politique de confidentialité</h2>
            <LegalContent content={privacy} />
          </section>
        </div>
      )}
    </div>
  );
}
