import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: Infinity, gcTime: 5 * 60 * 1000, retry: false, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});

/** Todas las lecturas cuelgan de ['data']: tras cualquier escritura se refrescan juntas (la base es pequeña y local). */
export const DATA = 'data';

export function invalidateAll() {
  return queryClient.invalidateQueries({ queryKey: [DATA] });
}
