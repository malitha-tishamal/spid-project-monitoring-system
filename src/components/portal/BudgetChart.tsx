import type { BudgetPoint } from '@/lib/data/dashboard';

const GRID_LINES = [0, 1, 2, 3, 4];

export function BudgetChart({ data }: { data: BudgetPoint[] }) {
  const max = Math.max(...data.map((point) => point.allocated));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-slate-800 dark:text-slate-200">
          <span className="h-2 w-2 rounded-xs bg-primary-300" />
          Allocated
        </span>
        <span className="flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-slate-800 dark:text-slate-200">
          <span className="h-2 w-2 rounded-xs bg-secondary-500" />
          Utilised
        </span>
        <span className="ml-auto font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-400">
          LKR billions
        </span>
      </div>

      <div className="relative mt-4 h-[190px]">
        <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
          {GRID_LINES.map((line) => (
            <div key={line} className="border-t border-dashed border-portal-line" />
          ))}
        </div>

        <div className="relative flex h-full items-end justify-around gap-4 px-1 sm:gap-6 sm:px-2">
          {data.map((point) => (
            <div
              key={point.district}
              className="flex h-full flex-1 flex-col items-center justify-end"
            >
              <div className="flex h-full w-full items-end justify-center gap-2 sm:gap-3">
                <div
                  className="relative w-7 bg-primary-200 transition-colors hover:bg-primary-300 sm:w-10"
                  style={{ height: `${(point.allocated / max) * 88}%` }}
                  title={`${point.district} allocated: LKR ${point.allocated.toFixed(2)}B`}
                />
                <div
                  className="relative w-7 bg-secondary-500 transition-colors hover:bg-secondary-600 sm:w-10"
                  style={{ height: `${(point.utilised / max) * 88}%` }}
                  title={`${point.district} utilised: LKR ${point.utilised.toFixed(2)}B`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex justify-around gap-4 border-t border-portal-line pt-2.5">
        {data.map((point) => (
          <div key={point.district} className="flex-1 text-center">
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.08em] text-slate-900 dark:text-slate-100">
              {point.district}
            </p>
            <p className="mt-0.5 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-300">
              {point.utilised.toFixed(2)} / {point.allocated.toFixed(2)} B
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
