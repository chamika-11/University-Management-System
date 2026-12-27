const FRIENDLY = {
  NETWORK: 'Cannot reach the server. Check your connection and try again.',
  CIRCUIT_OPEN: 'This service is temporarily unavailable. Please try again shortly.',
  RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
};

/** The backend error code (`{ code }` in the error envelope), or 'NETWORK' when there was no response. */
export const errorCode = (error) => {
  if (!error) return null;
  if (error.response) return error.response.data?.code || null;
  if (error.request || error.code === 'ERR_NETWORK') return 'NETWORK';
  return null;
};

/** A human-readable message for any error thrown by the API client. */
export const parseError = (error, fallback = 'Something went wrong.') => {
  if (!error) return fallback;
  const code = errorCode(error);
  if (code && FRIENDLY[code]) return FRIENDLY[code];
  const data = error.response?.data;
  if (data?.errors?.length) {
    // zod validation details: [{ field, message }]
    return data.errors.map((e) => (e.field ? `${e.field}: ${e.message}` : e.message)).join('; ');
  }
  return data?.message || error.message || fallback;
};
