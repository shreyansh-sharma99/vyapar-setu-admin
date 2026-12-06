import apiClient from '@/utility/Http';

/** GET /lookups/products?q=&limit=&itemType= */
export const searchProductsApi = async (q, { limit = 20, itemType } = {}) => {
  // withGst: today's GST from the GST master (Master Settings → GST Rates), not the product card
  const params = { q: q || '', limit, withGst: true };
  if (itemType) params.itemType = itemType;
  const response = await apiClient.get('/lookups/products', { params });
  return response.data?.data || [];
};

export const getProductApi = async (id) => {
  const response = await apiClient.get(`/products/${id}`);
  return response.data?.data || null;
};

/** Active suppliers for pickers. */
export const searchSuppliersApi = async (q) => {
  const params = { page: 1, limit: 20, isActive: true, sort: 'name', order: 'asc' };
  if (q) params.search = q;
  const response = await apiClient.get('/suppliers', { params });
  return response.data?.data || [];
};

export const getSupplierApi = async (id) => {
  const response = await apiClient.get(`/suppliers/${id}`);
  return response.data?.data || null;
};

export const supplierOptionsLoader = async (q) => {
  const rows = await searchSuppliersApi(q);
  return rows.map((s) => ({
    value: s._id,
    label: s.companyName ? `${s.name} (${s.companyName})` : s.name,
    sub: [s.phone, s.gstin].filter(Boolean).join(' · '),
    data: s,
  }));
};

/** Purchase lines: goods only — a service is never bought or stocked. */
export const productOptionsLoader = () => async (q) => {
  const rows = await searchProductsApi(q, { itemType: 'goods' });
  return rows.map((p) => ({
    value: p._id,
    label: p.name,
    sub: [
      p.sku,
      p.unit,
      `Cost ₹${Number(p.lastPurchasePrice || p.costPrice || 0).toFixed(2)}`,
      `Stock ${p.currentStock ?? 0}`,
    ]
      .filter(Boolean)
      .join(' · '),
    data: p,
  }));
};
