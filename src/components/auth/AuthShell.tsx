import { Building2, Droplets, LockKeyhole, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { ContourPattern } from './ContourPattern';

const HUBS = ['Galle DEO', 'Matara DEO', 'Hambantota DEO'];

type AuthShellProps = {
  header: string;
  subheader?: string;
  children: ReactNode;
};

export function AuthShell({ header, subheader, children }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(380px,42%)_1fr]">
      <aside className="relative hidden overflow-hidden bg-portal-navy lg:flex lg:flex-col">
        <ContourPattern />

        <div className="relative z-10 flex h-full flex-col p-10 xl:p-12">
          <div className="inline-flex w-fit items-center gap-2 border border-white/20 bg-white/[0.06] px-3 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-secondary-400 shadow-[0_0_0_3px_rgba(13,148,136,0.22)]" />
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/85">
              GOV.LK Sovereign Portal
            </span>
          </div>

          <div className="mt-10 flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-sm bg-white shadow-[0_10px_24px_-10px_rgba(0,0,0,0.55)]">
              <Droplets className="h-7 w-7 text-primary-700" strokeWidth={1.5} />
            </div>
            <div className="pt-0.5">
              <h1 className="font-heading text-[17px] font-semibold uppercase leading-[1.3] tracking-[0.01em] text-white xl:text-[19px]">
                Southern Provincial
                <br />
                Irrigation Department
              </h1>
              <p className="intl mt-2 text-[11px] leading-relaxed text-white/55">
                දකුණු පළාත් වාරිමාර්ග දෙපාර්තමේන්තුව
              </p>
              <p className="intl text-[11px] leading-relaxed text-white/55">
                தென் மாகாண நீர்ப்பாசனத் திணைக்களம்
              </p>
            </div>
          </div>

          <div className="mt-10 border border-white/[0.12] bg-white/[0.055] p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/45">
              Mission Statement &amp; Scope
            </p>
            <p className="mt-2.5 text-[13px] leading-[1.65] text-white/85">
              Centralized Irrigation Project Monitoring &amp; Digital Asset
              Management Platform (SPIPMS).
            </p>
          </div>

          <div className="mt-8">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/45">
              Operational Command Hubs
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {HUBS.map((hub) => (
                <span
                  key={hub}
                  className="inline-flex items-center gap-1.5 border border-white/15 bg-white/[0.06] px-2.5 py-1.5 font-mono text-[10px] tracking-[0.02em] text-white/80"
                >
                  <Building2 className="h-3 w-3 text-white/50" strokeWidth={1.75} />
                  {hub}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-auto pt-12">
            <div className="flex gap-3 border border-white/10 bg-[#00284f]/85 p-3.5">
              <ShieldAlert className="mt-px h-4 w-4 shrink-0 text-white/65" strokeWidth={1.75} />
              <p className="text-[10px] leading-[1.6] text-white/50">
                <span className="font-semibold text-white/85">Strict Compliance:</span>{' '}
                Unauthorized access prohibited under Computer Crimes Act No. 24 of
                2007 (Sri Lanka). Direct access restricted to Department Intranet
                and authorized VPN nodes.
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex items-center gap-3 border-b border-portal-line bg-[#f4f8fd] px-5 py-4 sm:px-8 lg:px-10">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-primary-200 bg-white text-primary-600">
            <LockKeyhole className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <p className="min-w-0 truncate font-heading text-[15px] font-semibold text-portal-ink">
            {header}
            {subheader ? (
              <span className="intl font-normal text-neutral-500"> / {subheader}</span>
            ) : null}
          </p>
          <div className="ml-auto hidden items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-neutral-400 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-secondary-500" />
            Secure Channel
          </div>
        </header>

        <div className="bg-portal-navy px-5 py-4 lg:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-white">
              <Droplets className="h-5 w-5 text-primary-700" strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <p className="truncate font-heading text-[11px] font-semibold uppercase leading-tight tracking-[0.03em] text-white">
                Southern Provincial Irrigation Department
              </p>
              <p className="intl truncate text-[9px] text-white/55">
                දකුණු පළාත් වාරිමාර්ග දෙපාර්තමේන්තුව
              </p>
            </div>
            <span className="ml-auto hidden shrink-0 items-center gap-1.5 border border-white/20 bg-white/[0.06] px-2 py-1 font-mono text-[8px] uppercase tracking-[0.14em] text-white/75 xs:flex">
              <span className="h-1 w-1 rounded-full bg-secondary-400" />
              GOV.LK
            </span>
          </div>
        </div>

        <main className="flex flex-1 justify-center px-5 py-8 sm:px-8 lg:justify-start lg:px-12 lg:py-12">
          <div className="w-full max-w-[560px]">{children}</div>
        </main>

        <footer className="flex flex-col items-start gap-2.5 border-t border-portal-line px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-8 lg:px-10">
          <p className="text-[10.5px] text-neutral-500">
            © 2026 Southern Provincial Irrigation Department, Sri Lanka.
          </p>
          <p className="border border-primary-100 bg-portal-input px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-neutral-500">
            Provincial Director&apos;s Office, Galle
          </p>
        </footer>
      </div>
    </div>
  );
}
