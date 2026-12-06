import apiClient from '@/utility/Http';

/**
 * GET /dashboard/overview?today=YYYY-MM-DD → { data: { collect, today, recent, stock, bills, followUps }, errors }
 * Blocks the user's role cannot see are left out; a failed block is named in `errors`.
 */
export const getDashboardOverviewApi = async (today) => {
  const response = await apiClient.get('/dashboard/overview', { params: { today } });
  return { data: response.data?.data || {}, errors: response.data?.errors || {} };
};
