import type { StatusSegment } from '@/lib/data/dashboard';

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function StatusDonut({ data }: { data: StatusSegment[] }) {
  const total = data.reduce((sum, segment) => sum + segment.value, 0);
  let cursor = 0;

  return (
    <div>
      <div className="relative mx-auto h-[164px] w-[164px]">
        <svg viewBox="0 0 140 140" className="h-full w-full" role="img" aria-label="Project status distribution">
          <circle
            cx="70"
            cy="70"
            r={RADIUS}
            fill="none"
            stroke="var(--color-neutral-100)"
            strokeWidth="13"
          />
          {data.map((segment) => {
            const length = (segment.value / total) * CIRCUMFERENCE;
            const offset = cursor;
            cursor += length;
            return (
              <circle
                key={segment.label}
                cx="70"
                cy="70"
                r={RADIUS}
                fill="none"
                stroke={segment.color}
                strokeWidth="13"
                strokeDasharray={`${Math.max(length - 2.5, 0)} ${CIRCUMFERENCE - Math.max(length - 2.5, 0)}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-heading text-[27px] font-semibold leading-none text-portal-ink">
            {total}
          </span>
          <span className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.14em] text-neutral-400">
            Projects
          </span>
        </div>
      </div>

      <ul className="mt-4 space-y-2 border-t border-portal-line pt-3.5">
        {data.map((segment) => (
          <li key={segment.label} className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: segment.color }}
              aria-hidden="true"
            />
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{segment.label}</span>
            <span className="ml-auto font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
              {segment.value}
            </span>
            <span className="w-10 text-right font-mono text-xs font-extrabold text-slate-700 dark:text-slate-300">
              {Math.round((segment.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
