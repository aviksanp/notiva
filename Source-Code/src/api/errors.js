/**
 * Consistent API error normalization for user-facing mobile error messages.
 *
 * @format
 */

export class ApiError extends Error {
  constructor(message, { status = null, code = 'API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function formatFastApiDetail(detail) {
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim();
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (first && typeof first === 'object') {
      const field = Array.isArray(first.loc)
        ? first.loc[first.loc.length - 1]
        : null;
      const msg = first.msg || 'Invalid value';
      return field ? `${field}: ${msg}` : msg;
    }
  }
  return null;
}

export function normalizeApiError(error) {
  if (error instanceof ApiError) {
    return error;
  }

  const code = error?.code || '';
  const rawMessage = error?.message || '';

  if (
    code === 'ECONNABORTED' ||
    rawMessage.toLowerCase().includes('timeout')
  ) {
    return new ApiError(
      'Request timed out. Please check your connection and try again.',
      { code: 'TIMEOUT' },
    );
  }

  if (!error?.response) {
    return new ApiError(
      'Unable to reach the Notiva server. Please check your network connection.',
      { code: 'NETWORK_ERROR' },
    );
  }

  const { status, data } = error.response;
  const parsedDetail =
    formatFastApiDetail(data?.detail) ||
    (typeof data?.message === 'string' ? data.message : null);

  if (parsedDetail) {
    return new ApiError(parsedDetail, {
      status,
      code: `HTTP_${status}`,
      details: data,
    });
  }

  if (status === 401) {
    return new ApiError('Your session has expired. Please sign in again.', {
      status,
      code: 'UNAUTHORIZED',
      details: data,
    });
  }
  if (status === 403) {
    return new ApiError('You do not have permission to perform this action.', {
      status,
      code: 'FORBIDDEN',
      details: data,
    });
  }
  if (status >= 500) {
    return new ApiError(
      'The Notiva server encountered an error. Please try again later.',
      { status, code: 'SERVER_ERROR', details: data },
    );
  }

  return new ApiError('Something went wrong. Please try again.', {
    status,
    code: `HTTP_${status}`,
    details: data,
  });
}
