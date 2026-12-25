/**
 * Authentication and user profile API methods using the shared Axios client.
 *
 * @format
 */

import { apiClient } from './client';

export async function registerAccount({
  email,
  username,
  fullName = null,
  password,
}) {
  const response = await apiClient.post('/auth/register', {
    email,
    username,
    full_name: fullName,
    password,
  });
  return response.data;
}

export async function loginAccount({ email, password }) {
  const response = await apiClient.post('/auth/login', {
    email,
    password,
  });
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/users/me');
  return response.data;
}

export async function fetchMyMemberships() {
  const response = await apiClient.get('/users/me/memberships');
  return response.data;
}

export async function updateMyProfile({ username, fullName }) {
  const response = await apiClient.patch('/users/me', {
    username,
    full_name: fullName,
  });
  return response.data;
}
