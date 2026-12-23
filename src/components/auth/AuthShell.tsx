import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ShieldCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Soft3DIcon, type SoftIconTone } from '@/components/common/Soft3DIcon';

const AUTH_IMAGE =
  'https://miaoda-site-img.s3cdn.medo.dev/images/KLing_5a216480-eed2-47b2-8faa-12769eace79e.jpg';

export interface AuthHighlight {
  icon: LucideIcon;
  tone: SoftIconTone;
  title: string;
  description: string;
}

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  panelTitle: string;
  panelText: string;
  highlights: AuthHighlight[];
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export function AuthShell({
  eyebrow,
  title,
  description,
  panelTitle,
  panelText,
  highlights,
  children,
  footer,
  wide = false,
}: AuthShellProps) {
  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="relative hidden shrink-0 overflow-hidden bg-sidebar md:flex md:w-[44%] md:flex-col md:justify-between md:p-10 lg:w-1/2">
        <img
          src={AUTH_IMAGE}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-sidebar/95 via-sidebar/85 to-sidebar/55"
        />
        <div aria-hidden="true" className="grid-lines absolute inset-0 opacity-20" />

        <Link to="/" className="relative inline-flex w-fit items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-card">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-heading text-xl font-extrabold tracking-tight text-sidebar-foreground">Mozice</span>
        </Link>

        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/60">
            {panelTitle}
          </p>
          <h2 className="mt-4 text-balance font-heading text-3xl font-extrabold leading-tight text-sidebar-foreground lg:text-4xl">
            {panelText}
          </h2>

          <ul className="mt-8 space-y-4">
            {highlights.map((item) => (
              <li key={item.title} className="flex items-start gap-3">
                <Soft3DIcon icon={item.icon} tone={item.tone} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-sidebar-foreground">{item.title}</p>
                  <p className="mt-0.5 text-pretty text-xs leading-relaxed text-sidebar-foreground/65">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-sidebar-foreground/55">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Connexion sécurisée · Données chiffrées
        </p>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col bg-muted/40">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 md:hidden">
          <Link to="/" className="inline-flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="truncate font-heading text-lg font-extrabold tracking-tight">Mozice</span>
          </Link>
          <Link
            to="/"
            className="shrink-0 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Retour au site
          </Link>
        </div>

        <div className="flex flex-1 items-start justify-center px-4 py-8 md:items-center md:px-8 md:py-12">
          <div className={wide ? 'w-full max-w-xl' : 'w-full max-w-md'}>
            <div className="rounded-xl border border-border bg-card p-5 shadow-card md:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
              <h1 className="mt-2 text-balance font-heading text-2xl font-extrabold tracking-tight md:text-3xl">
                {title}
              </h1>
              <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>

              <div className="mt-6">{children}</div>
            </div>

            {footer ? <div className="mt-5 text-center text-sm text-muted-foreground">{footer}</div> : null}

            <p className="mt-6 hidden text-center text-xs text-muted-foreground md:block">
              <Link to="/" className="underline-offset-4 hover:text-foreground hover:underline">
                Retour au site public
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
