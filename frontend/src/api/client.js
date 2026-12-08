export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

// Base URL of the Spare Plate backend API. Defaults to the dev-server proxy; set VITE_API_URL to call the API directly.
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

const toQuery = (params) => {
  if (!params) return '';
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => !isEmpty(v))).toString();
  return qs ? `?${qs}` : '';
};

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Could not reach Spare Plate. Check your connection and try again.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message || 'Something went wrong', data.fields);
  return data;
}

export const api = {
  get: (path, params) => request('GET', path + toQuery(params)),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
};
