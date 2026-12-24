/**
 * Shared Axios API client with environment baseURL, timeouts, and error normalization.
 *
 * @format
 */

import axios from 'axios';
import { API_CONFIG } from '../config/env';
import { normalizeApiError } from './errors';

export const apiClient = axios.create({
  baseURL: API_CONFIG.baseUrl,
  timeout: API_CONFIG.timeoutMs,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.response.use(
  response => response,
  error => Promise.reject(normalizeApiError(error)),
);

export function setAuthToken(token) {
  if (token) {
    apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
}

export function clearAuthToken() {
  delete apiClient.defaults.headers.common.Authorization;
}

export function configureApiClient({ baseURL, timeout } = {}) {
  if (baseURL) {
    apiClient.defaults.baseURL = baseURL.replace(/\/+$/, '');
  }
  if (typeof timeout === 'number' && timeout > 0) {
    apiClient.defaults.timeout = timeout;
  }
}
