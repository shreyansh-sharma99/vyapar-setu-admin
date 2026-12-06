import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import {
  Button, Card, EmptyState, LINE_TD, LINE_TF, LINE_TH, LineItemsTable, LineRow, SkeletonRows, StatusBadge,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { getSalesInvoicesApi } from '../services/salesInvoiceService';

/*
 * Day-wise view of the Sales Invoices list (the register is the DataTable in SalesInvoiceList):
 *   <InvoicesDayWise …/>  invoices grouped by day with day totals and the taxable / GST split
 * Reads the same list API as the register (max 500 invoices).
 */

const LIMIT = 500;
const inr = (n) => '₹ ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const OFF = ['draft', 'void', 'cancelled'];
const customerName = (i) => i.customerSnapshot?.name || i.customerId?.firstName || 'Walk-in';
const taxable = (i) => Number(i.totalAmount || 0) - Number(i.taxAmount || 0) - Number(i.roundOff || 0);
const statusLabel = (s) => ({ partially_paid: 'Part paid', void: 'Voided' })[s];

/** Loads `params` from the list API; refetches when `deps` change. Returns { rows, loading, error }. */
function useInvoices(paramsList, deps) {
  const key = JSON.stringify(paramsList);
  const [state, setState] = useState({ key: null, rows: [], error: null });
  useEffect(() => {
    let alive = true;
    Promise.all(paramsList.map((p) => getSalesInvoicesApi({ page: 1, limit: LIMIT, ...p })))
      .then((res) => alive && setState({ key, rows: res.flatMap((r) => r?.data || []), error: null }))
      .catch((e) => alive && setState({ key, rows: [], error: e?.response?.data?.message || 'Could not load invoices.' }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers paramsList
  }, [key, ...deps]);
  return { rows: state.key === key ? state.rows : [], loading: state.key !== key, error: state.key === key ? state.error : null };
}

/** The same row actions as the register, as small icon buttons. */
function RowIcons({ items }) {
  return (
    <div className="flex items-center gap-0.5">
      {items.filter((a) => a && !a.divider).map((a) => {
        const Icon = a.icon;
        return (
          <Button
            key={a.label}
            variant="ghost"
            size="icon-sm"
            title={a.label}
            aria-label={a.label}
            className={cn('h-7 w-7', a.danger ? 'text-danger hover:bg-danger-soft' : 'text-ink-muted hover:text-brand-ink')}
            onClick={a.onClick}
          >
            <Icon />
          </Button>
        );
      })}
    </div>
  );
}

/**
 * Invoices grouped by invoice day, newest first, with day totals (drafts and voided are listed but not counted).
 *   <InvoicesDayWise params={{ status, dateFrom, dateTo }} rowActions={fn} onOpen={fn} refreshToken={invoices} />
 */
export function InvoicesDayWise({ params, rowActions, onOpen, refreshToken }) {
  const { rows, loading, error } = useInvoices([params], [refreshToken]);

  const days = useMemo(() => {
    const map = new Map();
    rows.forEach((i) => {
      const d = dayjs(i.invoiceDate).format('YYYY-MM-DD');
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(i);
    });
    return [...map.entries()]
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([d, list]) => ({ day: d, list: list.sort((a, b) => new Date(b.invoiceDate) - new Date(a.invoiceDate)), sums: sums(list) }));
  }, [rows]);
  const all = sums(rows);

  return (
    <Card padding="none" className="overflow-hidden">
      {loading ? (
        <div className="p-5"><SkeletonRows rows={6} cols={6} /></div>
      ) : error ? (
        <EmptyState title="Couldn't load this list" text={error} />
      ) : days.length === 0 ? (
        <EmptyState title="No invoices in this period" text="Pick another period or status above." />
      ) : (
        <LineItemsTable
          minWidth={1060}
          className="[&_td]:whitespace-nowrap [&_th]:whitespace-nowrap [&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:z-[1] [&_td:first-child]:bg-surface [&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-[1]"
          head={
            <tr>
              <th className={LINE_TH}>Actions</th>
              <th className={LINE_TH}>Date / customer</th>
              <th className={LINE_TH}>Invoice</th>
              <th className={LINE_TH}>Status</th>
              <th className={cn(LINE_TH, 'text-right')}>Taxable ₹</th>
              <th className={cn(LINE_TH, 'text-right')}>GST ₹</th>
              <th className={cn(LINE_TH, 'text-right')}>Total ₹</th>
              <th className={cn(LINE_TH, 'text-right', 'hidden 2xl:table-cell')}>Received ₹</th>
              <th className={cn(LINE_TH, 'text-right')}>Balance ₹</th>
            </tr>
          }
          foot={
            <tr>
              <td className={LINE_TF} />
              <td className={LINE_TF} colSpan={2}>Total · {days.length} days · {rows.length} invoices{rows.length >= LIMIT ? ` (first ${LIMIT})` : ''} · drafts and voided not counted</td>
              <td className={LINE_TF} />
              <MoneyCells s={all} cls={LINE_TF} />
            </tr>
          }
        >
          {days.map(({ day, list, sums: s }) => (
            <DayRows key={day} day={day} list={list} s={s} rowActions={rowActions} onOpen={onOpen} />
          ))}
        </LineItemsTable>
      )}
    </Card>
  );
}

function sums(list) {
  const live = list.filter((i) => !OFF.includes(i.status));
  const add = (f) => live.reduce((n, i) => n + Number(f(i) || 0), 0);
  return { taxable: add(taxable), gst: add((i) => i.taxAmount), total: add((i) => i.totalAmount), paid: add((i) => i.paidAmount), due: add((i) => i.balanceAmount) };
}

function MoneyCells({ s, cls }) {
  return (
    <>
      <td className={cn(cls, 'text-right tabular-nums')}>{inr(s.taxable)}</td>
      <td className={cn(cls, 'text-right tabular-nums')}>{inr(s.gst)}</td>
      <td className={cn(cls, 'text-right tabular-nums')}>{inr(s.total)}</td>
      <td className={cn(cls, 'text-right tabular-nums text-success', 'hidden 2xl:table-cell')}>{inr(s.paid)}</td>
      <td className={cn(cls, 'text-right tabular-nums', s.due > 0 && 'text-danger')}>{inr(s.due)}</td>
    </>
  );
}

function DayRows({ day, list, s, rowActions, onOpen }) {
  return (
    <>
      <tr className="[&>td]:border-t-2 [&>td]:border-t-line-strong [&>td]:bg-fill-2 [&>td]:font-semibold">
        <td className={cn(LINE_TD, '!bg-fill-2')} />
        <td className={cn(LINE_TD, 'align-middle text-ink')} colSpan={2}>
          {dayjs(day).format('ddd, DD MMM YYYY')}
          <span className="ml-2 text-xs font-normal text-ink-subtle">{list.length} invoice{list.length > 1 ? 's' : ''}</span>
        </td>
        <td className={LINE_TD} />
        <MoneyCells s={s} cls={cn(LINE_TD, 'align-middle')} />
      </tr>
      {list.map((i) => {
        const off = OFF.includes(i.status);
        return (
          <LineRow key={i._id} className="cursor-pointer" onClick={(e) => !e.target.closest('button') && onOpen(i)}>
            <td className={cn(LINE_TD, 'align-middle')}><RowIcons items={rowActions(i)} /></td>
            <td className={cn(LINE_TD, 'pl-8 align-middle')}>
              <span className="font-semibold text-ink">{customerName(i)}</span>
              <span className="ml-2 text-xs text-ink-subtle">{dayjs(i.invoiceDate).format('h:mm a')}</span>
            </td>
            <td className={cn(LINE_TD, 'align-middle font-mono text-[13px]')}>{i.invoiceNumber}</td>
            <td className={cn(LINE_TD, 'align-middle')}><StatusBadge status={i.status} label={statusLabel(i.status)} /></td>
            <td className={cn(LINE_TD, 'text-right align-middle tabular-nums', off && 'text-ink-subtle')}>{inr(taxable(i))}</td>
            <td className={cn(LINE_TD, 'text-right align-middle tabular-nums', off && 'text-ink-subtle')}>{inr(i.taxAmount)}</td>
            <td className={cn(LINE_TD, 'text-right align-middle font-semibold tabular-nums', off && 'text-ink-subtle')}>{inr(i.totalAmount)}</td>
            <td className={cn(LINE_TD, 'text-right align-middle tabular-nums', 'hidden 2xl:table-cell', off ? 'text-ink-subtle' : 'text-success')}>{off ? '—' : inr(i.paidAmount)}</td>
            <td className={cn(LINE_TD, 'text-right align-middle tabular-nums', !off && i.balanceAmount > 0 ? 'text-danger' : 'text-ink-subtle')}>{off ? '—' : inr(i.balanceAmount)}</td>
          </LineRow>
        );
      })}
    </>
  );
}
