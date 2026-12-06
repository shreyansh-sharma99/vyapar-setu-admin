import { cn } from '@/lib/utils';

const TONE = { danger: 'text-danger', success: 'text-success', warning: 'text-warning', muted: 'text-ink-subtle' };

/**
 * One bordered bar of totals that also works as a filter (Tally / register style, no floating cards).
 *   <SummaryStrip value={status} onChange={setStatus} items={[
 *     { value: 'all', label: 'All', count: 14, amount: '₹ 2,81,593', sub: 'all dates' },
 *     { value: 'unpaid', label: 'Unpaid', count: 4, amount: '₹ 45,050 due', tone: 'danger' },
 *   ]} />
 * Without onChange it is a read-only strip.
 */
function SummaryStrip({ items = [], value, onChange, className }) {
  const cols = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6' }[items.length] ?? 'lg:grid-cols-6';
  return (
    <div className={cn('grid grid-cols-2 overflow-hidden rounded-card border border-line bg-surface sm:grid-cols-3', cols, className)} role={onChange ? 'tablist' : undefined}>
      {items.map((it) => {
        const on = onChange && value === it.value;
        const Tag = onChange ? 'button' : 'div';
        return (
          <Tag
            key={it.value ?? it.label}
            type={onChange ? 'button' : undefined}
            role={onChange ? 'tab' : undefined}
            aria-selected={onChange ? on : undefined}
            onClick={onChange ? () => onChange(it.value) : undefined}
            className={cn(
              '-mb-px -mr-px flex min-w-0 flex-col gap-0.5 border-b border-r border-line px-4 py-2.5 text-left transition-colors',
              onChange && 'cursor-pointer hover:bg-fill-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ui-ring)]',
              on && 'bg-brand-soft shadow-[inset_0_-2px_0_var(--ui-accent)] hover:bg-brand-soft'
            )}
          >
            <span className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted">
              <span className="truncate">{it.label}</span>
              {it.count !== undefined && <span className="tabular-nums text-ink-subtle">{it.count}</span>}
            </span>
            <span className={cn('truncate text-base font-bold tabular-nums text-ink', TONE[it.tone])}>{it.amount}</span>
            {it.sub && <span className="truncate text-[11px] text-ink-subtle">{it.sub}</span>}
          </Tag>
        );
      })}
    </div>
  );
}

export { SummaryStrip };
