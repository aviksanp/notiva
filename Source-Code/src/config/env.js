/**
 * Environment-based API configuration for the Notiva mobile app.
 *
 * @format
 */

import { Platform } from 'react-native';

export const DEFAULT_TIMEOUT_MS = 10000;

export function getDefaultApiBaseUrl() {
  if (
    typeof global !== 'undefined' &&
    typeof global.__NOTIVA_API_URL__ === 'string' &&
    global.__NOTIVA_API_URL__.trim()
  ) {
    return global.__NOTIVA_API_URL__.trim().replace(/\/+$/, '');
  }

  if (
    typeof process !== 'undefined' &&
    process.env &&
    typeof process.env.NOTIVA_API_URL === 'string' &&
    process.env.NOTIVA_API_URL.trim()
  ) {
    return process.env.NOTIVA_API_URL.trim().replace(/\/+$/, '');
  }

  return Platform.OS === 'android'
    ? 'http://10.0.2.2:8000'
    : 'http://127.0.0.1:8000';
}

export const API_CONFIG = {
  baseUrl: getDefaultApiBaseUrl(),
  timeoutMs: DEFAULT_TIMEOUT_MS,
};
