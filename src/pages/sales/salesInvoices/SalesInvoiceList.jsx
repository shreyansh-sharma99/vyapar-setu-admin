import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  Plus, Check, CreditCard, Ban, Mail, Copy, Trash2, Download, Eye, Edit2, Send, Printer, FileText,
} from 'lucide-react';
import { encryptData } from '@/utility/crypto';
import { formatDocDate } from '@/utility/dateTiming';
import DeleteModal from '@/components/modal/DeleteModal';
import {
  Button, Card, DataTable, DateRangePicker, Field, Input, Modal, PageHeader, Segmented, Select, SummaryStrip, Textarea, ToastStack,
} from '@/components/ui';
import { InvoicesDayWise } from './components/InvoiceViews';
import InvoiceQuickView from './components/InvoiceQuickView';
import {
  getSalesInvoices,
  deleteSalesInvoice,
  confirmSalesInvoice,
  markSalesInvoicePaid,
  voidSalesInvoice,
  sendPaymentReminder,
  generatePaymentLink,
  duplicateSalesInvoice,
  clearSalesInvoiceToast,
} from './services/salesInvoiceSlice';
import { downloadInvoiceLayoutPdf, printInvoiceLayout } from './invoiceLayoutPdf';

const inr = (n) => '₹ ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// The "Voided" filter is stored as `void` on the server.
const apiStatus = (s) => (s === 'voided' ? 'void' : s);

// Invoice date filter: quick periods, or "custom" with the range picker.
const PERIODS = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: 'fy', label: 'This financial year' },
  { value: 'custom', label: 'Custom range…' },
];
// Views of the list; the choice is kept in the address (?view=day) so it can be bookmarked.
const VIEWS = [
  { value: 'register', label: 'Register' },
  { value: 'day', label: 'Day-wise' },
];

const fyStart = (d) => (d.month() >= 3 ? d.year() : d.year() - 1);
function periodRange(period, custom) {
  const t = dayjs();
  const r = {
    today: [t, t],
    week: [t.startOf('week'), t],
    month: [t.startOf('month'), t],
    lastMonth: [t.subtract(1, 'month').startOf('month'), t.subtract(1, 'month').endOf('month')],
    fy: [dayjs(`${fyStart(t)}-04-01`), dayjs(`${fyStart(t) + 1}-03-31`)],
    custom,
  }[period];
  return r?.[0] && r?.[1] ? { dateFrom: r[0].format('YYYY-MM-DD'), dateTo: r[1].format('YYYY-MM-DD') } : {};
}

export default function SalesInvoiceList() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { invoices, summary, loading, meta, toast: reduxToast } = useSelector((state) => state.salesInvoice);

  const [toasts, setToasts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [period, setPeriod] = useState('all');
  const [customRange, setCustomRange] = useState(null);
  const dates = periodRange(period, customRange);
  const [searchParams, setSearchParams] = useSearchParams();
  const view = VIEWS.some((v) => v.value === searchParams.get('view')) ? searchParams.get('view') : 'register';
  const setView = (v) => setSearchParams(v === 'register' ? {} : { view: v }, { replace: true });

  // Modal states
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, invoiceId: null });
  const [paymentModal, setPaymentModal] = useState({ isOpen: false, invoice: null, amount: '', method: 'cash', reference: '', notes: '' });
  const [voidModal, setVoidModal] = useState({ isOpen: false, invoiceId: null, reason: '' });
  // Quick view (wide screens): the invoice of the clicked row, in a side panel over the register
  const [peekId, setPeekId] = useState(null);

  const showToast = (message, color = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, color }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  useEffect(() => {
    fetchInvoices();
  }, [dispatch, currentPage, pageSize, selectedStatus, dates.dateFrom, dates.dateTo]);

  const fetchInvoices = () => {
    const params = {
      page: currentPage,
      limit: pageSize,
      ...dates,
      withSummary: true, // the status cards' totals come in the same call
    };
    if (selectedStatus !== 'all') {
      params.status = apiStatus(selectedStatus);
    }
    if (searchTerm.trim()) {
      params.search = searchTerm.trim();
    }
    dispatch(getSalesInvoices(params));
  };

  useEffect(() => {
    if (location.state?.message) {
      showToast(location.state.message, location.state.color || 'success');
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  useEffect(() => {
    if (reduxToast) {
      showToast(reduxToast.message, reduxToast.color);
      dispatch(clearSalesInvoiceToast());
      fetchInvoices();
    }
  }, [reduxToast, dispatch]);

  const handleCreateClick = () => {
    navigate('/sales/invoices/create');
  };

  const handleViewClick = (item) => {
    const encryptedId = encodeURIComponent(encryptData(item._id));
    navigate(`/sales/invoices/view/${encryptedId}`);
  };

  // Row click: quick view from 1024px, the full page on smaller screens
  const handleRowClick = (item) => {
    if (window.matchMedia('(min-width: 1024px)').matches) setPeekId(item._id);
    else handleViewClick(item);
  };
  const peekRow = peekId ? (invoices || []).find((r) => r._id === peekId) : null;

  const handleEditClick = (item) => {
    if (item.status !== 'draft') {
      showToast('Only draft invoices can be edited.', 'warning');
      return;
    }
    const encryptedId = encodeURIComponent(encryptData(item._id));
    navigate(`/sales/invoices/edit/${encryptedId}`);
  };

  const handleDeleteClick = (item) => {
    if (item.status !== 'draft') {
      showToast('Only draft invoices can be deleted.', 'warning');
      return;
    }
    setDeleteModal({ isOpen: true, invoiceId: item._id });
  };

  const handleConfirmDelete = () => {
    if (deleteModal.invoiceId) {
      dispatch(deleteSalesInvoice(deleteModal.invoiceId));
      setDeleteModal({ isOpen: false, invoiceId: null });
    }
  };

  const handleConfirmInvoice = (id) => {
    dispatch(confirmSalesInvoice(id));
  };

  const handleMarkPaidClick = (item) => {
    setPaymentModal({
      isOpen: true,
      invoice: item,
      amount: item.balanceAmount,
      method: 'cash',
      reference: '',
      notes: '',
    });
  };

  const handlePaymentSubmit = (e) => {
    e.preventDefault();
    if (!paymentModal.amount || Number(paymentModal.amount) <= 0) {
      showToast('Please enter a valid amount.', 'danger');
      return;
    }
    dispatch(
      markSalesInvoicePaid({
        id: paymentModal.invoice._id,
        payload: {
          amount: Number(paymentModal.amount),
          paymentMethod: paymentModal.method,
          reference: paymentModal.reference,
          notes: paymentModal.notes,
        },
      })
    );
    setPaymentModal({ isOpen: false, invoice: null, amount: '', method: 'cash', reference: '', notes: '' });
  };

  const handleVoidClick = (item) => {
    setVoidModal({ isOpen: true, invoiceId: item._id, reason: '', fromChallan: !!item.deliveryChallanId });
  };

  const handleVoidSubmit = (e) => {
    e.preventDefault();
    if (!voidModal.reason.trim() || voidModal.reason.trim().length < 3) {
      showToast('Reason must be at least 3 characters.', 'danger');
      return;
    }
    dispatch(
      voidSalesInvoice({
        id: voidModal.invoiceId,
        payload: { voidReason: voidModal.reason.trim() },
      })
    );
    setVoidModal({ isOpen: false, invoiceId: null, reason: '' });
  };

  const handleSendReminder = (id) => {
    dispatch(sendPaymentReminder(id));
  };

  const handleGeneratePaymentLink = (id) => {
    dispatch(generatePaymentLink(id));
  };

  const handleDuplicate = (id) => {
    dispatch(duplicateSalesInvoice(id));
  };

  const handlePrint = async (item) => {
    try {
      showToast('Preparing the bill to print...', 'info');
      await printInvoiceLayout({ id: item._id });
    } catch {
      showToast('Could not open the print dialog.', 'danger');
    }
  };

  const handleDownloadPdf = async (item) => {
    try {
      showToast('Preparing invoice PDF...', 'info');
      await downloadInvoiceLayoutPdf({ id: item._id });
      showToast('PDF downloaded successfully.', 'success');
    } catch (err) {
      showToast('Failed to download PDF.', 'danger');
    }
  };

  // Process summary metrics (all dates; the server summary has no date filter)
  const getSummaryMetric = (statusId) => {
    const item = (summary || []).find(
      (s) => s._id === statusId || (statusId === 'voided' && s._id === 'void')
    );
    return {
      count: item?.count || 0,
      amount: item?.totalAmount || 0,
      // still owed after payments and approved returns (older servers: total − paid)
      due: Math.max(0, item?.balanceAmount ?? ((item?.totalAmount || 0) - (item?.paidAmount || 0))),
      paid: item?.paidAmount || 0, // money actually received (a return is not money in)
    };
  };

  const draftMetrics = getSummaryMetric('draft');
  const unpaidMetrics = getSummaryMetric('unpaid');
  const partMetrics = getSummaryMetric('partially_paid');
  const paidMetrics = getSummaryMetric('paid');
  const voidMetrics = getSummaryMetric('voided');
  const allCount = (summary || []).reduce((n, s) => n + (s.count || 0), 0);
  const allAmount = (summary || []).reduce((n, s) => n + (['void', 'cancelled'].includes(s._id) ? 0 : s.totalAmount || 0), 0);

  const changeStatus = (status) => {
    setSelectedStatus(status);
    setCurrentPage(1);
  };
  const changePeriod = (p) => {
    setPeriod(p);
    if (p !== 'custom') setCustomRange(null);
    setCurrentPage(1);
  };
  const customerName = (item) => item.customerSnapshot?.name || item.customerId?.firstName || 'Walk-in';
  const customerPhone = (item) => item.customerSnapshot?.phone || item.customerId?.phone;
  const dueLine = (item) => {
    if (!(item.balanceAmount > 0) || !item.dueDate || !['unpaid', 'partially_paid'].includes(item.status)) return null;
    const late = dayjs().startOf('day').diff(dayjs(item.dueDate).startOf('day'), 'day');
    return (
      <div className={late > 0 ? 'text-[11px] font-medium text-danger' : 'text-[11px] font-normal text-ink-subtle'}>
        due {dayjs(item.dueDate).format('DD MMM')}{late > 0 ? ` · ${late} d late` : ''}
      </div>
    );
  };

  // By customer view: one reminder per unpaid / part-paid invoice of that customer, and their ledger
  const openLedger = (customerId) => navigate('/customers/ledger/' + encodeURIComponent(encryptData(customerId)));

  // Totals of the rows on this page (voided and drafts left out of money columns)
  const live = (invoices || []).filter((i) => !['void', 'cancelled', 'draft'].includes(i.status));
  const sum = (key) => live.reduce((n, i) => n + Number(i[key] || 0), 0);
  const closePayment = () => setPaymentModal({ isOpen: false, invoice: null, amount: '', method: 'cash', reference: '', notes: '' });
  const closeVoid = () => setVoidModal({ isOpen: false, invoiceId: null, reason: '' });

  const columns = [
    { key: 'invoiceNumber', header: 'Invoice', type: 'mono', sortable: true, mobile: 'title', cellClassName: 'font-semibold' },
    {
      key: 'customerId',
      header: 'Customer',
      sortable: true,
      render: (item) => (
        <div className="min-w-0 max-w-[180px]" title={customerName(item)}>
          <div className="truncate font-semibold text-ink">{customerName(item)}</div>
          <div className="text-[11.5px] tabular-nums text-ink-subtle">{customerPhone(item) || 'No phone'}</div>
        </div>
      ),
    },
    {
      key: 'invoiceDate',
      header: 'Date',
      sortable: true,
      render: (item) => (
        <div title={formatDocDate(item.invoiceDate, item.createdAt)}>
          <div>{dayjs(item.invoiceDate).format('DD MMM YY')}</div>
          {item.createdAt && <div className="text-[11.5px] text-ink-subtle">{dayjs(item.createdAt).format('h:mm a')}</div>}
        </div>
      ),
    },
    { key: 'totalAmount', header: 'Amount (₹)', type: 'money', sortable: true, mobile: 'amount' },
    { key: 'paidAmount', header: 'Paid (₹)', type: 'money', sortable: true, hideBelow: '2xl', cellClassName: 'font-medium text-success' },
    {
      key: 'balanceAmount',
      header: 'Balance (₹)',
      type: 'money',
      sortable: true,
      render: (item) => (
        <>
          <span className={item.balanceAmount > 0 ? 'text-danger' : 'font-normal text-ink-subtle'}>{inr(item.balanceAmount)}</span>
          {dueLine(item)}
        </>
      ),
    },
    {
      key: 'returns',
      header: 'Product returned',
      hideBelow: 'lg',
      render: (item) => {
        const rets = item.returns || [];
        if (!rets.length) return <span className="text-ink-subtle">—</span>;
        const items = rets.flatMap((r) => r.items || []);
        const amount = rets.reduce((n, r) => n + Number(r.totalAmount || 0), 0);
        const draft = rets.some((r) => r.status === 'draft');
        const label = items.map((l) => `${l.productName} × ${Number(l.qty)}`).join(', ');
        return (
          <div className="min-w-0 max-w-[200px]" title={`${rets.map((r) => r.returnNumber).join(', ')}: ${label}`}>
            <div className="truncate text-ink">{items.slice(0, 2).map((l) => `${l.productName} × ${Number(l.qty)}`).join(', ')}{items.length > 2 ? ` +${items.length - 2} more` : ''}</div>
            <div className="text-[11.5px] tabular-nums text-ink-subtle">{inr(amount)}{draft ? ' · Draft' : ''}</div>
          </div>
        );
      },
    },
    { key: 'status', header: 'Status', type: 'status', sortable: true, statusLabel: (item) => ({ partially_paid: 'Part paid', void: 'Voided' })[item.status] },
  ];

  const rowActions = (item) => [
    { label: 'View', icon: Eye, onClick: () => handleViewClick(item) },
    item.status === 'draft' && { label: 'Edit', icon: Edit2, onClick: () => handleEditClick(item) },
    item.status === 'draft' && { label: 'Confirm invoice', icon: Check, onClick: () => handleConfirmInvoice(item._id) },
    ['unpaid', 'partially_paid'].includes(item.status) && { label: 'Record payment', icon: CreditCard, onClick: () => handleMarkPaidClick(item) },
    item.status === 'unpaid' && { label: 'Send reminder', icon: Mail, onClick: () => handleSendReminder(item._id) },
    item.status === 'unpaid' && { label: 'Payment link', icon: Send, onClick: () => handleGeneratePaymentLink(item._id) },
    { label: 'Print', icon: Printer, onClick: () => handlePrint(item) },
    { label: 'Download PDF', icon: Download, onClick: () => handleDownloadPdf(item) },
    { label: 'Duplicate', icon: Copy, onClick: () => handleDuplicate(item._id) },
    item.status === 'unpaid' && item.canReturn !== false && { label: 'Void invoice', icon: Ban, danger: true, onClick: () => handleVoidClick(item) },
    item.status === 'draft' && { divider: true },
    item.status === 'draft' && { label: 'Delete draft', icon: Trash2, danger: true, onClick: () => handleDeleteClick(item) },
  ];

  const dateFilter = (
    <>
      <div className="w-44">
        <Select searchable={false} aria-label="Invoice date" size="sm" value={period} onChange={changePeriod} options={PERIODS} />
      </div>
      {period === 'custom' && (
        <div className="w-64">
          <DateRangePicker size="sm" value={customRange} onChange={(r) => { setCustomRange(r); setCurrentPage(1); }} allowClear={false} />
        </div>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Sales Invoices"
        actions={
          <>
            <Segmented aria-label="List view" size="sm" options={VIEWS} value={view} onChange={setView} />
            <Button startIcon={<Plus />} onClick={handleCreateClick}>Create Invoice</Button>
          </>
        }
      />

      <SummaryStrip
        value={selectedStatus}
        onChange={changeStatus}
        items={[
          { value: 'all', label: 'All invoices', count: allCount, amount: inr(allAmount), sub: `${inr(unpaidMetrics.due + partMetrics.due)} to collect` },
          { value: 'draft', label: 'Draft', count: draftMetrics.count, amount: inr(draftMetrics.amount), sub: 'not issued yet' },
          { value: 'unpaid', label: 'Unpaid', count: unpaidMetrics.count, amount: `${inr(unpaidMetrics.due)} due`, tone: 'danger', sub: 'nothing received' },
          { value: 'partially_paid', label: 'Part paid', count: partMetrics.count, amount: `${inr(partMetrics.due)} due`, tone: 'warning', sub: `${inr(partMetrics.paid)} received` },
          { value: 'paid', label: 'Paid', count: paidMetrics.count, amount: inr(paidMetrics.amount), tone: 'success', sub: 'fully received' },
          { value: 'voided', label: 'Voided', count: voidMetrics.count, amount: inr(voidMetrics.amount), tone: 'muted', sub: 'cancelled bills' },
        ]}
      />

      {view === 'day' && (
        <>
          <Card padding="sm" className="flex flex-wrap items-center gap-2">
            {dateFilter}
            <span className="ml-auto text-xs text-ink-subtle">Status from the strip above · newest day first</span>
          </Card>
          <InvoicesDayWise
            params={{ ...dates, ...(selectedStatus !== 'all' ? { status: apiStatus(selectedStatus) } : {}) }}
            rowActions={rowActions}
            onOpen={handleViewClick}
            refreshToken={invoices}
          />
        </>
      )}

      {view === 'register' && (
        <InvoiceQuickView
          row={peekRow}
          rows={invoices || []}
          onMove={(r) => setPeekId(r._id)}
          onClose={() => setPeekId(null)}
          onOpenFull={handleViewClick}
          rowActions={rowActions}
          onLedger={openLedger}
          refreshToken={invoices}
        />
      )}

      {view === 'register' && (
      <DataTable
        columns={columns}
        rows={invoices}
        loading={loading}
        filters={dateFilter}
        footer={invoices?.length ? {
          label: `Total · ${invoices.length} on this page`,
          values: { totalAmount: inr(sum('totalAmount')), paidAmount: inr(sum('paidAmount')), balanceAmount: inr(sum('balanceAmount')) },
        } : undefined}
        search={{
          value: searchTerm,
          onChange: setSearchTerm,
          placeholder: 'Search by invoice or customer...',
          onSubmit: () => {
            setCurrentPage(1);
            fetchInvoices();
          },
          onClear: () => {
            setSearchTerm('');
            setCurrentPage(1);
            const params = { page: 1, limit: pageSize, ...dates };
            if (selectedStatus !== 'all') params.status = apiStatus(selectedStatus);
            dispatch(getSalesInvoices(params));
          },
        }}
        rowActions={rowActions}
        onRowClick={handleRowClick}
        empty={{
          icon: FileText,
          title: 'No sales invoices found',
          text: "Click 'Create Invoice' to make one.",
          action: <Button startIcon={<Plus />} onClick={handleCreateClick}>Create Invoice</Button>,
        }}
        pagination={{
          page: currentPage,
          pageSize,
          total: meta?.total || meta?.totalRows || meta?.count || 0,
          onPageChange: setCurrentPage,
          onPageSizeChange: (size) => {
            setPageSize(size);
            setCurrentPage(1);
          },
          pageSizeOptions: [10, 20, 50, 100],
        }}
      />
      )}

      {/* Record payment */}
      <Modal
        open={paymentModal.isOpen}
        onClose={closePayment}
        title="Record payment"
        subtitle={`Invoice ${paymentModal.invoice?.invoiceNumber || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={closePayment}>Cancel</Button>
            <Button type="submit" form="si-payment-form">Save Receipt</Button>
          </>
        }
      >
        <form id="si-payment-form" onSubmit={handlePaymentSubmit} className="flex flex-col gap-4">
          <Field label="Payment method">
            <Select
              searchable={false}
              value={paymentModal.method}
              onChange={(v) => setPaymentModal({ ...paymentModal, method: v })}
              options={[
                { value: 'cash', label: 'Cash' },
                { value: 'upi', label: 'UPI' },
                { value: 'card', label: 'Card' },
                { value: 'bank_transfer', label: 'Bank Transfer' },
                { value: 'cheque', label: 'Cheque' },
                { value: 'online', label: 'Online Payment' },
              ]}
            />
          </Field>
          <Field label="Payment amount (₹)" required hint={`Outstanding: ${inr(paymentModal.invoice?.balanceAmount)}`}>
            <Input
              type="number"
              step="0.01"
              required
              value={paymentModal.amount}
              onChange={(e) => setPaymentModal({ ...paymentModal, amount: e.target.value })}
              className="text-right tabular-nums"
            />
          </Field>
          <Field label="Reference / Txn ID">
            <Input
              placeholder="Optional transaction reference"
              value={paymentModal.reference}
              onChange={(e) => setPaymentModal({ ...paymentModal, reference: e.target.value })}
            />
          </Field>
          <Field label="Notes">
            <Textarea
              rows={2}
              placeholder="Optional notes for this payment receipt"
              value={paymentModal.notes}
              onChange={(e) => setPaymentModal({ ...paymentModal, notes: e.target.value })}
            />
          </Field>
        </form>
      </Modal>

      {/* Void invoice */}
      <Modal
        open={voidModal.isOpen}
        onClose={closeVoid}
        title="Void sales invoice"
        subtitle={voidModal.fromChallan
          ? 'This invoice was made from a delivery challan. Voiding it puts that stock back.'
          : 'This will cancel the invoice and restock inventory values.'}
        footer={
          <>
            <Button variant="secondary" onClick={closeVoid}>Cancel</Button>
            <Button type="submit" form="si-void-form" variant="danger">Void Invoice</Button>
          </>
        }
      >
        <form id="si-void-form" onSubmit={handleVoidSubmit}>
          <Field label="Reason for voiding" required>
            <Textarea
              required
              rows={3}
              placeholder="Enter cancellation reason (min. 3 characters)..."
              value={voidModal.reason}
              onChange={(e) => setVoidModal({ ...voidModal, reason: e.target.value })}
            />
          </Field>
        </form>
      </Modal>

      {/* Delete draft */}
      <DeleteModal
        isOpen={deleteModal.isOpen}
        isLoading={loading}
        onClose={() => setDeleteModal({ isOpen: false, invoiceId: null })}
        onConfirm={handleConfirmDelete}
        title="Delete Draft Invoice"
        message="Are you sure you want to delete this draft invoice? This action cannot be undone."
      />

      <ToastStack toasts={toasts} />
    </div>
  );
}
