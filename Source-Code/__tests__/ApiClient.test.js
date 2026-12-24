/**
 * @format
 */

import {
  apiClient,
  ApiError,
  clearAuthToken,
  configureApiClient,
  loginAccount,
  normalizeApiError,
  registerAccount,
  setAuthToken,
} from '../src/api';
import { API_CONFIG, DEFAULT_TIMEOUT_MS } from '../src/config/env';

afterEach(() => {
  clearAuthToken();
  configureApiClient({
    baseURL: API_CONFIG.baseUrl,
    timeout: DEFAULT_TIMEOUT_MS,
  });
  jest.restoreAllMocks();
});

test('shared apiClient uses configured baseURL and timeout', () => {
  expect(apiClient.defaults.baseURL).toBe(API_CONFIG.baseUrl);
  expect(apiClient.defaults.timeout).toBe(DEFAULT_TIMEOUT_MS);
});

test('setAuthToken and clearAuthToken manage Authorization header', () => {
  setAuthToken('jwt-token-123');
  expect(apiClient.defaults.headers.common.Authorization).toBe(
    'Bearer jwt-token-123',
  );

  clearAuthToken();
  expect(apiClient.defaults.headers.common.Authorization).toBeUndefined();
});

test('normalizeApiError converts timeout, network, and FastAPI errors cleanly', () => {
  const timeoutErr = normalizeApiError({ code: 'ECONNABORTED', message: 'timeout of 10000ms exceeded' });
  expect(timeoutErr).toBeInstanceOf(ApiError);
  expect(timeoutErr.code).toBe('TIMEOUT');
  expect(timeoutErr.message).toContain('timed out');

  const networkErr = normalizeApiError({ message: 'Network Error' });
  expect(networkErr).toBeInstanceOf(ApiError);
  expect(networkErr.code).toBe('NETWORK_ERROR');
  expect(networkErr.message).toContain('Unable to reach the Notiva server');

  const conflictErr = normalizeApiError({
    response: { status: 409, data: { detail: 'Email already registered' } },
  });
  expect(conflictErr.status).toBe(409);
  expect(conflictErr.message).toBe('Email already registered');

  const validationErr = normalizeApiError({
    response: {
      status: 422,
      data: {
        detail: [{ loc: ['body', 'password'], msg: 'String should have at least 8 characters' }],
      },
    },
  });
  expect(validationErr.status).toBe(422);
  expect(validationErr.message).toBe('password: String should have at least 8 characters');
});

test('authApi calls shared apiClient endpoints', async () => {
  const postSpy = jest
    .spyOn(apiClient, 'post')
    .mockResolvedValueOnce({ data: { id: 1, email: 'a@notiva.app' } })
    .mockResolvedValueOnce({
      data: { access_token: 'abc', token_type: 'bearer', expires_in: 1800 },
    });

  const reg = await registerAccount({
    email: 'a@notiva.app',
    username: 'alice',
    fullName: 'Alice',
    password: 'StrongPassword123!',
  });
  expect(reg.id).toBe(1);
  expect(postSpy).toHaveBeenNthCalledWith(1, '/auth/register', {
    email: 'a@notiva.app',
    username: 'alice',
    full_name: 'Alice',
    password: 'StrongPassword123!',
  });

  const login = await loginAccount({
    email: 'a@notiva.app',
    password: 'StrongPassword123!',
  });
  expect(login.access_token).toBe('abc');
  expect(postSpy).toHaveBeenNthCalledWith(2, '/auth/login', {
    email: 'a@notiva.app',
    password: 'StrongPassword123!',
  });
});
