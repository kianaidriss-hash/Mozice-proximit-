import type { AccountType, BillingPeriod, ListingStatus, SubscriptionStatus } from '@/types/types';

export const SITE_NAME = 'Mozice';

export const ACCOUNT_TYPES: { value: AccountType; label: string; plural: string; path: string; icon: string }[] = [
  { value: 'hotel', label: 'Hôtel', plural: 'Hôtels', path: '/hotels', icon: 'hotel' },
  { value: 'apartment', label: 'Appartement', plural: 'Appartements', path: '/apartments', icon: 'home' },
  { value: 'restaurant', label: 'Restaurant', plural: 'Restaurants', path: '/restaurants', icon: 'utensils' },
  { value: 'car_rental', label: 'Location de voitures', plural: 'Voitures', path: '/cars', icon: 'car' },
];

export const CATEGORY_LABEL: Record<AccountType, string> = {
  hotel: 'Hôtel',
  apartment: 'Appartement',
  restaurant: 'Restaurant',
  car_rental: 'Location de voitures',
};

export const CATEGORY_PATH: Record<AccountType, string> = {
  hotel: '/hotels',
  apartment: '/apartments',
  restaurant: '/restaurants',
  car_rental: '/cars',
};

export const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  draft: 'Brouillon',
  pending: 'En attente de validation',
  published: 'Publiée',
  rejected: 'Rejetée',
  suspended: 'Suspendue',
  expired: 'Expirée',
};

export const LISTING_STATUS_CLASS: Record<ListingStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  pending: 'bg-warning/15 text-warning',
  published: 'bg-primary/12 text-primary',
  rejected: 'bg-destructive/12 text-destructive',
  suspended: 'bg-muted text-muted-foreground',
  expired: 'bg-muted text-muted-foreground',
};

export const SUBSCRIPTION_STATUS_LABEL: Record<SubscriptionStatus, string> = {
  trial: "Essai gratuit",
  active: 'Actif',
  expired: 'Expiré',
  suspended: 'Suspendu',
  cancelled: 'Résilié',
};

export const BILLING_PERIOD_LABEL: Record<BillingPeriod, string> = {
  monthly: 'Mensuel',
  yearly: 'Annuel',
};

export const AMENITY_OPTIONS = [
  'Wi-Fi',
  'Climatisation',
  'Piscine',
  'Parking',
  'Restaurant',
  'Spa',
  'Salle de sport',
  'Petit-déjeuner',
  'Cuisine équipée',
  'Machine à laver',
  'Balcon',
  'Terrasse',
  'Bar',
  'Musique live',
  'GPS',
  'Bluetooth',
  'Caméra de recul',
  'Eau chaude',
  'Coffre-fort',
  'Minibar',
  'Bureau',
  'Groupes acceptés',
];

export const SERVICE_OPTIONS = [
  'Réception 24h',
  'Room service',
  'Blanchisserie',
  'Navette aéroport',
  'Salle de conférence',
  'Ménage hebdomadaire',
  'Eau et électricité inclus',
  'Service continu',
  'Plats à emporter',
  'Réservation de table',
  'Assurance tous risques',
  'Assistance 24h',
  'Kilométrage illimité',
];

export const TRANSMISSION_OPTIONS = ['Automatique', 'Manuelle'];

export const SECRET_QUESTIONS = [
  'Quel est le nom de votre premier animal de compagnie ?',
  'Quelle est votre ville de naissance ?',
  'Quel est le nom de votre école primaire ?',
  'Quel est votre plat préféré ?',
  'Quel est le prénom de votre meilleur ami d’enfance ?',
];

export const SORT_OPTIONS = [
  { value: 'relevance', label: 'Pertinence' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'popularity', label: 'Popularité' },
  { value: 'recent', label: 'Plus récentes' },
] as const;

export const PAGE_SIZE = 12;
