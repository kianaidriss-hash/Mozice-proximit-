export function formatCurrency(amount: number | null | undefined, currency = 'XAF'): string {
  if (amount === null || amount === undefined) return '—';
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(amount);
  return `${formatted} ${currency}`;
}

export function formatCompact(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '0';
  return new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(amount);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(
    new Date(value),
  );
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function formatRelative(value: string | null | undefined): string {
  if (!value) return '—';
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `il y a ${days} j`;
  return formatDate(value);
}

export function daysLeft(value: string | null | undefined): number {
  if (!value) return 0;
  return Math.max(0, Math.ceil((new Date(value).getTime() - Date.now()) / 86400000));
}

export function initials(first?: string | null, last?: string | null): string {
  return `${(first ?? '').charAt(0)}${(last ?? '').charAt(0)}`.toUpperCase() || 'MZ';
}

export function whatsappLink(phone: string | null | undefined, message?: string): string {
  const digits = (phone ?? '').replace(/[^\d]/g, '');
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${text}`;
}

export function mapsEmbedUrl(lat: number | null, lng: number | null, query?: string | null): string {
  const key = 'AIzaSyB_LJOYJL-84SMuxNB7LtRGhxEQLjswvy0';
  if (lat !== null && lng !== null) {
    return `https://www.google.com/maps/embed/v1/place?key=${key}&q=${lat},${lng}&language=fr&region=cn&zoom=15`;
  }
  return `https://www.google.com/maps/embed/v1/place?key=${key}&q=${encodeURIComponent(query ?? 'Brazzaville, Congo')}&language=fr&region=cn&zoom=13`;
}

export function primaryPrice(listing: {
  price_night?: number | null;
  price_day?: number | null;
  price_hour?: number | null;
  price_week?: number | null;
  price_month?: number | null;
  price_sejour?: number | null;
}): { amount: number | null; unit: string } {
  if (listing.price_night) return { amount: listing.price_night, unit: '/ nuit' };
  if (listing.price_day) return { amount: listing.price_day, unit: '/ jour' };
  if (listing.price_hour) return { amount: listing.price_hour, unit: '/ heure' };
  if (listing.price_week) return { amount: listing.price_week, unit: '/ semaine' };
  if (listing.price_month) return { amount: listing.price_month, unit: '/ mois' };
  if (listing.price_sejour) return { amount: listing.price_sejour, unit: '/ séjour' };
  return { amount: null, unit: '' };
}
