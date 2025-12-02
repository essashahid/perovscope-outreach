const numberFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export const formatNumber = (value: number | string | null | undefined) => {
  const numericValue = typeof value === 'number' ? value : Number(value ?? 0);
  if (Number.isNaN(numericValue)) {
    return '—';
  }

  return numberFormatter.format(numericValue);
};

export const formatCurrency = (value: number | string | null | undefined) => {
  const numericValue = typeof value === 'number' ? value : Number(value ?? 0);
  if (!numericValue || Number.isNaN(numericValue)) {
    return '—';
  }

  return currencyFormatter.format(numericValue);
};

export const formatDateTime = (value?: string | null) => {
  if (!value) {
    return '—';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

export const formatDate = (value?: string | null) => {
  if (!value) {
    return '—';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleDateString(undefined, {
    dateStyle: 'medium',
  });
};



