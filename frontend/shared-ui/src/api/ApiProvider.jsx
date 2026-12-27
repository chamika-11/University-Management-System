import React, { createContext, useContext } from 'react';

const ApiContext = createContext(null);

/** Makes the portal's API client (from createApiClient) available to shared components. */
export function ApiProvider({ client, children }) {
  return <ApiContext.Provider value={client}>{children}</ApiContext.Provider>;
}

export function useApi() {
  const api = useContext(ApiContext);
  if (!api) throw new Error('useApi must be used inside <ApiProvider>');
  return api;
}
