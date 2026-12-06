import { useEffect, useState } from 'react';
import apiClient from '@/utility/Http';

/**
 * Catalog dropdown names (categories, subcategories, brands, manufacturers), loaded with
 * one small call — GET /lookups/catalog-options — and kept for a few minutes so every page
 * that needs them (product list & form, services, import / export, stock overview) shares it.
 *
 * The copy is dropped when:
 *  - a category, subcategory, brand or manufacturer is added, edited, deleted or switched
 *    on/off, or products are imported (they can add these) — see the interceptor below;
 *  - the login / business changes (the cache is tied to the access token);
 *  - it is older than FRESH_MS.
 */

const FRESH_MS = 5 * 60 * 1000;
const EMPTY = { categories: [], subcategories: [], brands: [], manufacturers: [] };
const CHANGES = /^\/?(categories|subcategories|brands|manufacturers|products\/import)(\/|\?|$)/;

let cache = null; // { key, at, promise }

const sessionKey = () => {
  try {
    return localStorage.getItem('_v_at') || '';
  } catch {
    return '';
  }
};

export const invalidateCatalogOptions = () => {
  cache = null;
};

// Any successful change to these lists drops the copy, wherever it was made from.
apiClient.interceptors.response.use((response) => {
  const method = String(response.config?.method || 'get').toLowerCase();
  if (method !== 'get' && CHANGES.test(String(response.config?.url || ''))) invalidateCatalogOptions();
  return response;
});

/** Resolves to { categories, subcategories, brands, manufacturers }; a failed load is not kept. */
export const getCatalogOptions = () => {
  const key = sessionKey();
  if (cache && cache.key === key && Date.now() - cache.at < FRESH_MS) return cache.promise;
  const promise = apiClient
    .get('/lookups/catalog-options')
    .then((res) => ({ ...EMPTY, ...(res.data?.data || {}) }))
    .catch((err) => {
      if (cache?.promise === promise) cache = null;
      throw err;
    });
  cache = { key, at: Date.now(), promise };
  return promise;
};

/** { categories, subcategories, brands, manufacturers, loading } for a page or form. */
export function useCatalogOptions() {
  const [state, setState] = useState({ ...EMPTY, loading: true });
  useEffect(() => {
    let live = true;
    getCatalogOptions()
      .then((data) => live && setState({ ...data, loading: false }))
      .catch(() => live && setState({ ...EMPTY, loading: false }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}
