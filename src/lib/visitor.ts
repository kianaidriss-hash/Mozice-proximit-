const VISITOR_ID_KEY = 'mozice.visitor.id';
const VISITOR_NAME_KEY = 'mozice.visitor.name';

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Identifiant anonyme stable, stocké localement, utilisé pour réguler les interactions. */
export function getVisitorId(): string {
  if (typeof window === 'undefined') return randomId();
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated = randomId();
    window.localStorage.setItem(VISITOR_ID_KEY, generated);
    return generated;
  } catch {
    return randomId();
  }
}

export function getVisitorName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(VISITOR_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setVisitorName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = name.trim().slice(0, 40);
    if (trimmed) window.localStorage.setItem(VISITOR_NAME_KEY, trimmed);
    else window.localStorage.removeItem(VISITOR_NAME_KEY);
  } catch {
    /* Stockage indisponible : le nom reste en mémoire. */
  }
}
