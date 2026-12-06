import { useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { BookOpen, CreditCard, Printer, Trash2 } from 'lucide-react';
import { Button, Card, LINE_TD, LINE_TH, LineItemsTable, LineRow } from '@/components/ui';
import { cn } from '@/lib/utils';
import { inr } from '@/pages/Invoices/invoiceLayout/components/invoiceDoc';
import { getCustomerDuesApi } from '../services/salesInvoiceService';
import { PAYMENT_METHOD_LABELS } from '../paymentMethods';

/*
 * Side panels of one sales invoice, shared by the invoice page and the quick view in the list:
 * PaymentCard, ReceiptsCard, CustomerCard (open invoices of the customer), ActivityCard, and
 * FitWidth (shrinks the printed bill to the space it has, never enlarges it).
 */

function Panel({ title, action, className, children }) {
  return (
    <Card padding="none" className={className}>
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <h3 className="m-0 !text-[11.5px] !font-semibold uppercase tracking-[0.06em] text-ink-subtle">{title}</h3>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      <div className="px-4 py-3">{children}</div>
    </Card>
  );
}

const Row = ({ label, value, className }) => (
  <div className={cn('flex items-baseline justify-between gap-3 py-0.5 text-sm', className)}>
    <span className="text-ink-muted">{label}</span>
    <span className="font-semibold tabular-nums text-ink">{value}</span>
  </div>
);

/** Total / received / balance with a progress bar; `onReceive` shows the Record payment button. */
export function PaymentCard({ invoice, onReceive }) {
  const total = Number(invoice.totalAmount || 0);
  const paid = Number(invoice.paidAmount || 0);
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  const late = invoice.dueDate && invoice.balanceAmount > 0 ? dayjs().startOf('day').diff(dayjs(invoice.dueDate).startOf('day'), 'day') : 0;
  return (
    <Panel
      title="Payment"
      action={invoice.dueDate && <span className={cn('text-xs font-medium', late > 0 ? 'text-danger' : 'text-ink-subtle')}>Due {dayjs(invoice.dueDate).format('DD MMM YYYY')}{late > 0 ? ` · ${late} d late` : ''}</span>}
    >
      <Row label="Invoice total" value={inr(total)} />
      <Row label="Received" value={<span className="text-success">{inr(paid)}</span>} />
      <div className="my-2 h-2 overflow-hidden rounded-sm bg-line" aria-label={`${pct}% received`}>
        <div className="h-full bg-success" style={{ width: `${pct}%` }} />
      </div>
      <Row label={<b className="text-ink">Balance</b>} value={<span className={invoice.balanceAmount > 0 ? 'text-danger' : 'text-ink-subtle'}>{inr(invoice.balanceAmount)}</span>} className="text-base" />
      {onReceive && (
        <Button fullWidth className="mt-3" startIcon={<CreditCard />} onClick={onReceive}>Record payment</Button>
      )}
    </Panel>
  );
}

/** Receipts taken against the invoice; print / delete buttons only when the handlers are given. */
export function ReceiptsCard({ receipts = [], onPrint, onDelete, busyId, onAdd }) {
  return (
    <Panel title={`Receipts · ${receipts.length}`} action={onAdd && <Button variant="link" size="sm" onClick={onAdd}>+ Add</Button>}>
      {receipts.length === 0 ? (
        <p className="m-0 text-sm text-ink-subtle">Nothing received yet.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {receipts.map((r) => (
            <li key={r._id} className="flex items-center gap-2 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-mono text-[12.5px] font-semibold text-ink">{r.receiptNumber}</span>
                <span className="block text-xs text-ink-subtle">
                  {dayjs(r.paymentDate).format('DD MMM YYYY')} · {PAYMENT_METHOD_LABELS[r.paymentMethod] || r.paymentMethod}{r.reference ? ` · ${r.reference}` : ''}
                </span>
              </span>
              <span className="font-semibold tabular-nums text-success">{inr(r.amount)}</span>
              {onPrint && (
                <Button variant="ghost" size="icon-sm" className="h-7 w-7" title="Print receipt" aria-label="Print receipt" loading={busyId === r._id} onClick={() => onPrint(r)}>
                  <Printer />
                </Button>
              )}
              {onDelete && (
                <Button variant="ghost" size="icon-sm" className="h-7 w-7 text-danger hover:bg-danger-soft" title="Delete receipt" aria-label="Delete receipt" onClick={() => onDelete(r)}>
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Customer on the bill + their other open invoices (unpaid and part paid). */
export function CustomerCard({ invoice, onLedger }) {
  const c = invoice.customerId && typeof invoice.customerId === 'object' ? invoice.customerId : null;
  const customerId = c?._id || (typeof invoice.customerId === 'string' ? invoice.customerId : null);
  const name = invoice.customerSnapshot?.name || [c?.firstName, c?.lastName].filter(Boolean).join(' ') || 'Walk-in customer';
  const phone = invoice.customerSnapshot?.phone || c?.phone;
  const gstin = invoice.customerSnapshot?.gstin || c?.gstin;

  // Open invoices of this customer: count and amount due, totalled on the server (one small call)
  const [open, setOpen] = useState({ id: null, dues: null });
  useEffect(() => {
    if (!customerId) return undefined;
    let alive = true;
    getCustomerDuesApi(customerId)
      .then((dues) => alive && setOpen({ id: customerId, dues }))
      .catch(() => alive && setOpen({ id: customerId, dues: { count: 0, due: 0 } }));
    return () => { alive = false; };
  }, [customerId]);
  const dues = open.id === customerId ? open.dues : null;
  const due = Number(dues?.due || 0);

  return (
    <Panel title="Customer" action={customerId && onLedger && <Button variant="link" size="sm" startIcon={<BookOpen />} onClick={() => onLedger(customerId)}>Ledger</Button>}>
      <div className="font-semibold text-ink">{name}</div>
      <div className="text-xs text-ink-subtle">{[phone, gstin && `GSTIN ${gstin}`].filter(Boolean).join(' · ') || 'No phone'}</div>
      {customerId && (
        <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-line pt-2 text-sm">
          <span className="text-ink-muted">{dues ? `${dues.count} open invoice${dues.count === 1 ? '' : 's'}` : 'Open invoices…'}</span>
          <span className={cn('font-semibold tabular-nums', due > 0 ? 'text-danger' : 'text-ink-subtle')}>{dues ? `${inr(due)} due` : ''}</span>
        </div>
      )}
      {c?.creditLimit > 0 && <div className="mt-1 text-xs text-ink-subtle">Credit limit {inr(c.creditLimit)}</div>}
    </Panel>
  );
}

/** What happened to the invoice, newest first, from the dates the invoice already has. */
export function ActivityCard({ invoice }) {
  const items = [
    { at: invoice.createdAt, text: invoice.status === 'draft' ? 'Draft created' : 'Invoice created', tone: 'muted' },
    ...(invoice.paymentHistory || []).map((r) => ({
      at: r.paymentDate,
      text: `Receipt ${r.receiptNumber} · ${inr(r.amount)} by ${PAYMENT_METHOD_LABELS[r.paymentMethod] || r.paymentMethod}`,
      tone: 'success',
    })),
    // a return's date has no time: show when it was made
    ...(invoice.returns || []).map((r) => ({ at: r.createdAt || r.returnDate, text: `Return ${r.returnNumber} · ${inr(r.totalAmount)}`, tone: 'warning' })),
    invoice.voidedAt && { at: invoice.voidedAt, text: `Voided${invoice.voidReason ? ` · ${invoice.voidReason}` : ''}`, tone: 'danger' },
    invoice.updatedAt && invoice.createdAt && dayjs(invoice.updatedAt).diff(dayjs(invoice.createdAt), 'minute') > 1 && { at: invoice.updatedAt, text: 'Last changed', tone: 'muted' },
  ]
    .filter((i) => i && i.at)
    .sort((a, b) => new Date(b.at) - new Date(a.at));
  const dot = { success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', muted: 'bg-line-strong' };
  return (
    <Panel title="Activity">
      <ol className="m-0 list-none p-0">
        {items.map((i, n) => (
          <li key={n} className="relative pb-3 pl-5 last:pb-0">
            <span className={cn('absolute left-0.5 top-1.5 size-2 rounded-full', dot[i.tone])} />
            {n < items.length - 1 && <span className="absolute bottom-0 left-[6.5px] top-4 w-px bg-line" />}
            <span className="block text-sm text-ink">{i.text}</span>
            <span className="block text-xs text-ink-subtle">{dayjs(i.at).format('DD MMM YYYY, h:mm a')}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/** Items of the invoice in a compact table (quick view). */
export function ItemsCard({ invoice }) {
  const lines = invoice.lineItems || [];
  return (
    <Panel title={`Items · ${lines.length}`}>
      <LineItemsTable
        className="-mx-4 -my-3 [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap"
        head={
          <tr>
            <th className={LINE_TH}>Item</th>
            <th className={cn(LINE_TH, 'text-right')}>Qty</th>
            <th className={cn(LINE_TH, 'text-right')}>Rate ₹</th>
            <th className={cn(LINE_TH, 'text-right')}>GST</th>
            <th className={cn(LINE_TH, 'text-right')}>Amount ₹</th>
          </tr>
        }
      >
        {lines.map((l, i) => (
          <LineRow key={i}>
            <td className={cn(LINE_TD, 'max-w-[220px] truncate font-medium')} title={l.productName}>{l.productName}</td>
            <td className={cn(LINE_TD, 'text-right tabular-nums')}>{l.qty} {l.unit}</td>
            <td className={cn(LINE_TD, 'text-right tabular-nums')}>{inr(l.rate)}</td>
            <td className={cn(LINE_TD, 'text-right tabular-nums')}>{l.taxPercent || 0}%</td>
            <td className={cn(LINE_TD, 'text-right font-semibold tabular-nums')}>{inr(l.total)}</td>
          </LineRow>
        ))}
      </LineItemsTable>
    </Panel>
  );
}

/** Shrinks its child (the printed bill, `width` px wide) to fit the box; never makes it bigger. */
export function FitWidth({ width, children }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el || !width) return undefined;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={ref} className="w-full">
      <div className="mx-auto bg-white shadow-card" style={{ width, zoom: scale }}>{children}</div>
    </div>
  );
}
