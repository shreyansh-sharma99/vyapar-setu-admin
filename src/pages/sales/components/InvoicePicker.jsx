import { useState } from 'react';
import AsyncSelect from '@/pages/purchase/components/AsyncSelect';
import { formatDate } from '@/utility/dateTiming';
import { getInvoicePickerApi } from '../salesInvoices/services/salesInvoiceService';

/** "INV-001 - Ravi (₹800.00)" */
const invoiceLabel = (inv) =>
  inv ? `${inv.invoiceNumber} - ${inv.customerSnapshot?.name || 'Walk-in'} (₹${Number(inv.totalAmount || 0).toFixed(2)})` : '';

const STATUS = { unpaid: 'Unpaid', partially_paid: 'Partly paid', paid: 'Paid' };

/**
 * Pick a sales invoice by typing its number, customer name or phone — the server sends
 * up to 20 matches (GET /sales-invoices/picker), not every bill of the shop.
 *
 * @param {string}   value      selected invoice id ('' = none)
 * @param {Object}   [selected] the selected invoice (for its label when it was not picked here)
 * @param {Function} onChange   (id, invoice | null)
 * @param {'return'|'credit'} purpose  return = only bills inside the return window
 */
export default function InvoicePicker({ value, selected = null, onChange, purpose = 'credit', customerId, disabled, invalid, placeholder = 'Search invoice no., customer or phone' }) {
  const [picked, setPicked] = useState(null); // { value, label } chosen in this picker

  const current = !value
    ? null
    : picked?.value === value
      ? picked
      : selected && String(selected._id) === String(value)
        ? { value, label: invoiceLabel(selected) }
        : { value, label: 'Selected invoice' };

  const loadOptions = async (q) => {
    const rows = await getInvoicePickerApi({ q: q || undefined, for: purpose, customerId: customerId || undefined, limit: 20 });
    return rows.map((inv) => ({
      value: inv._id,
      label: invoiceLabel(inv),
      sub: [formatDate(inv.invoiceDate), STATUS[inv.status] || inv.status].filter(Boolean).join(' · '),
      data: inv,
    }));
  };

  return (
    <AsyncSelect
      value={current}
      onChange={(opt) => {
        setPicked(opt ? { value: opt.value, label: opt.label } : null);
        onChange(opt?.value || '', opt?.data || null);
      }}
      loadOptions={loadOptions}
      placeholder={placeholder}
      disabled={disabled}
      error={invalid}
      clearable={!disabled}
      emptyText="No invoice found"
    />
  );
}
