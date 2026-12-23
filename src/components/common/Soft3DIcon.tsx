import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SoftIconTone = 'primary' | 'amber' | 'sky' | 'violet' | 'rose' | 'slate';
export type SoftIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASS: Record<SoftIconSize, string> = {
  xs: 'h-7 w-7',
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-16 w-16',
  xl: 'h-20 w-20',
};

const GLYPH_SIZE: Record<SoftIconSize, string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  xl: 'h-10 w-10',
};

interface Soft3DIconProps {
  icon: LucideIcon;
  tone?: SoftIconTone;
  size?: SoftIconSize;
  className?: string;
  /** Rendu décoratif : masqué des lecteurs d'écran. */
  decorative?: boolean;
  label?: string;
}

/**
 * Icône « Soft 3D » : tuile arrondie avec dégradé, reflet supérieur,
 * ombre portée douce et glyphe légèrement embossé.
 */
export function Soft3DIcon({
  icon: Icon,
  tone = 'primary',
  size = 'md',
  className,
  decorative = true,
  label,
}: Soft3DIconProps) {
  return (
    <span
      className={cn('soft-icon shrink-0', `soft-icon--${tone}`, SIZE_CLASS[size], className)}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
    >
      <Icon className={GLYPH_SIZE[size]} strokeWidth={2.1} aria-hidden="true" />
    </span>
  );
}

export default Soft3DIcon;
