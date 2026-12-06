import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { Button, Drawer, SkeletonRows, StatusBadge } from '@/components/ui';
import { cn } from '@/lib/utils';
import { getSalesInvoiceByIdApi } from '../services/salesInvoiceService';
import { CustomerCard, ItemsCard, PaymentCard, ReceiptsCard } from './InvoicePanels';

/*
 * Quick view of one invoice from the register (wide screens): the row's actions, payment, items,
 * receipts and customer in a side panel, with ↑ ↓ to move through the rows of the page and a link
 * to the full invoice page. The list stays where it was.
 */

const isTyping = (el) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const STATUS_LABEL = { partially_paid: 'Part paid', void: 'Voided' };

/**
 * row: the list row shown; rows: the rows of the page (for ↑ ↓); onMove(row); onClose; onOpenFull(row);
 * rowActions(row): the register's actions; onLedger(customerId); refreshToken: changes when the list reloads.
 */
export default function InvoiceQuickView({ row, rows = [], onMove, onClose, onOpenFull, rowActions, onLedger, refreshToken }) {
  // Full invoice (line items, receipts) for the row, fetched again when the list reloads after an action
  const [state, setState] = useState({ key: null, invoice: null, failed: false });
  const key = row ? `${row._id}|${row.status}|${row.paidAmount}|${row.updatedAt || ''}` : null;
  useEffect(() => {
    if (!row) return undefined;
    let alive = true;
    getSalesInvoiceByIdApi(row._id)
      .then((res) => alive && setState({ key, invoice: res?.data || res, failed: false }))
      .catch(() => alive && setState({ key, invoice: null, failed: true }));
    return () => { alive = false; };
  }, [row, key, refreshToken]);
  const loading = state.key !== key;
  // Until the full invoice arrives, show the list row (totals and status are already there)
  const invoice = !loading && state.invoice ? { ...row, ...state.invoice } : row;

  const at = row ? rows.findIndex((r) => r._id === row._id) : -1;
  const prev = at > 0 ? rows[at - 1] : null;
  const next = at >= 0 && at < rows.length - 1 ? rows[at + 1] : null;

  // ↑ ↓ move between invoices (the panel is a dialog, so the page shortcuts are off while it is open)
  useEffect(() => {
    if (!row) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(document.activeElement)) return;
      if (document.querySelectorAll('[aria-modal="true"]').length > 1) return; // a form opened over the panel
      const to = e.key === 'ArrowUp' ? prev : e.key === 'ArrowDown' ? next : null;
      if (!to) return;
      e.preventDefault();
      onMove(to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [row, prev, next, onMove]);

  if (!row) return null;
  const customer = invoice.customerSnapshot?.name || invoice.customerId?.firstName || 'Walk-in customer';
  const all = (rowActions?.(row) || []).filter((a) => a && !a.divider);
  // Record payment sits in the Payment card; View is this panel
  const recordPayment = all.find((a) => a.label === 'Record payment');
  const actions = all.filter((a) => a.label !== 'View' && a !== recordPayment);

  return (
    <Drawer
      open
      onClose={onClose}
      size="lg"
      className="max-w-[720px]"
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono">{invoice.invoiceNumber}</span>
          <StatusBadge status={invoice.status} size="sm" label={STATUS_LABEL[invoice.status]} />
          {invoice.invoiceType && <span className="text-xs font-semibold text-ink-subtle">{invoice.invoiceType}</span>}
        </span>
      }
      subtitle={`${customer} · ${dayjs(invoice.invoiceDate).format('DD MMM YYYY, h:mm a')}`}
      footer={
        <>
          <span className="mr-auto inline-flex items-center gap-2">
            <span className="inline-flex">
              <Button variant="secondary" size="icon" className="rounded-r-none" title="Previous invoice (↑)" aria-label="Previous invoice" disabled={!prev} onClick={() => onMove(prev)}><ChevronUp /></Button>
              <Button variant="secondary" size="icon" className="-ml-px rounded-l-none" title="Next invoice (↓)" aria-label="Next invoice" disabled={!next} onClick={() => onMove(next)}><ChevronDown /></Button>
            </span>
            {at >= 0 && <span className="text-xs text-ink-subtle">{at + 1} of {rows.length} · ↑ ↓</span>}
          </span>
          <Button startIcon={<ExternalLink />} onClick={() => onOpenFull(row)}>Open full page</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {/* The register's actions for this invoice */}
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => {
              const Icon = a.icon;
              return (
                <Button
                  key={a.label}
                  variant="secondary"
                  size="sm"
                  startIcon={Icon ? <Icon /> : undefined}
                  className={cn(a.danger && 'text-danger hover:bg-danger-soft hover:text-danger')}
                  onClick={a.onClick}
                >
                  {a.label}
                </Button>
              );
            })}
          </div>
        )}

        {invoice.voidReason && <p className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">Voided: {invoice.voidReason}</p>}

        <div className="grid gap-4 md:grid-cols-2">
          <PaymentCard invoice={invoice} onReceive={recordPayment?.onClick} />
          <CustomerCard invoice={invoice} onLedger={onLedger} />
        </div>

        {loading ? (
          <SkeletonRows rows={4} />
        ) : state.failed ? (
          <p className="m-0 text-sm text-danger">Could not load the items of this invoice. Open the full page to see them.</p>
        ) : (
          <>
            <ItemsCard invoice={invoice} />
            <ReceiptsCard receipts={invoice.paymentHistory || []} />
          </>
        )}
      </div>
    </Drawer>
  );
}
