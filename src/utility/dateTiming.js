import dayjs from 'dayjs';

// Format Date With Timing 
export const formatDateWithTiming = (dateString) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    }).format(date);
};

// Format Date With WithoutTiming
export const formatDate = (dateString) => {
    if (!dateString) return "—";
    const date = new Date(dateString.endsWith("Z") ? dateString : dateString + "Z");
    if (isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(date);
};

/** A document's own date (saved without a time) with the time it was created: "21 Nov 2026, 5:32 pm". */
export const formatDocDate = (date, createdAt) => {
  if (!date) return '—';
  const day = dayjs(date).format('DD MMM YYYY');
  return createdAt ? `${day}, ${dayjs(createdAt).format('h:mm a')}` : day;
};

/** A bill field value for display: a date field (YYYY-MM-DD) shows as "21 Dec 2026". */
export const formatFieldValue = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? dayjs(value).format('DD MMM YYYY') : value);
