import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Réinitialise le défilement en haut de page à chaque changement de route.
 * Le comportement natif du navigateur (restauration du scroll) est désactivé
 * pour garantir une ouverture systématique depuis le haut.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace('#', ''));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

export default ScrollToTop;
