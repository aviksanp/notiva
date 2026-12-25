/**
 * Authentication state provider connecting API calls and secure credential storage.
 *
 * @format
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  clearAuthToken,
  fetchCurrentUser,
  loginAccount,
  registerAccount,
  setAuthToken,
  updateMyProfile,
} from '../api';
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
} from '../storage/authStorage';
import {
  subscribeTokenRefresh,
  syncDevicePushToken,
  unregisterCurrentDeviceToken,
} from '../services/pushNotifications';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const stored = await loadAuthSession();
        if (!stored?.accessToken) {
          return;
        }
        setAuthToken(stored.accessToken);
        const profile = await fetchCurrentUser();
        if (!active) {
          return;
        }
        setAccessToken(stored.accessToken);
        setUser(profile);
        await saveAuthSession({
          accessToken: stored.accessToken,
          user: profile,
        });
      } catch {
        clearAuthToken();
        await clearAuthSession();
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setRestoring(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const signIn = async ({ email, password }) => {
    const tokenData = await loginAccount({ email, password });
    setAuthToken(tokenData.access_token);
    try {
      const profile = await fetchCurrentUser();
      await saveAuthSession({
        accessToken: tokenData.access_token,
        user: profile,
      });
      setAccessToken(tokenData.access_token);
      setUser(profile);
      return profile;
    } catch (err) {
      clearAuthToken();
      await clearAuthSession();
      throw err;
    }
  };

  const register = async ({ email, username, fullName, password }) => {
    await registerAccount({ email, username, fullName, password });
    return signIn({ email, password });
  };

  const updateProfile = async ({ username, fullName }) => {
    const updatedUser = await updateMyProfile({ username, fullName });
    setUser(updatedUser);
    if (accessToken) {
      await saveAuthSession({ accessToken, user: updatedUser });
    }
    return updatedUser;
  };

  const isAuthenticated = Boolean(user && accessToken);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }
    syncDevicePushToken().catch(() => {});
    const unsubscribe = subscribeTokenRefresh();
    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [isAuthenticated]);

  const signOut = async () => {
    await unregisterCurrentDeviceToken();
    clearAuthToken();
    await clearAuthSession();
    setAccessToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        restoring,
        isAuthenticated,
        signIn,
        register,
        updateProfile,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
