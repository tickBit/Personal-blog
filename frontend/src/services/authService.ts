import axios, { HttpStatusCode } from "axios";

import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "../consts/auth";
import { REFRESH_MARKER_COOKIE } from "../consts/auth";

const API_URL = import.meta.env.VITE_API_URL ?? "";

type TokenResponse = {
  accessToken: string;
};

export const AUTH_CONNECTION_ERROR = 0;

// Authentication state: the short-lived access token stays in memory, while the
// refresh credential is kept by the browser as an HttpOnly cookie.
let refreshPromise: Promise<string | null> | null = null;
let accessToken: string | null = null;
let sessionVersion = 0;
let canRefresh = true;
const listeners = new Set<() => void>();
// These requests carry browser credentials for authentication; they must not
// expose or persist the refresh token in application-owned storage.
const authRequest = { withCredentials: true, headers: { "X-Auth-Request": "1" } };

function setAccessToken(token: string | null) {
  accessToken = token;
  listeners.forEach((listener) => listener());
}

function clearLegacyTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

function clearRefreshMarker() {
  document.cookie = `${REFRESH_MARKER_COOKIE}=; Max-Age=0; Path=/`;
}

export const authService = {
  async login(username: string, password: string): Promise<number> {
    try {
      // Authentication: submit credentials to exchange them for an access token.
      // Authorization is enforced later by protected API endpoints.
      const response = await axios.post<TokenResponse>(`${API_URL}/auth/login`, {
        username,
        password,
      }, authRequest);

      if (!response.data?.accessToken) {
        return HttpStatusCode.InternalServerError;
      }

      sessionVersion++;
      refreshPromise = null;
      canRefresh = true;
      setAccessToken(response.data.accessToken);
      return response.status;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        return error.response?.status ?? AUTH_CONNECTION_ERROR;
      }

      return HttpStatusCode.InternalServerError;
    }
  },

  async logout() {
    // Authentication logout: immediately discard local auth state and request
    // that the server expire its refresh credential.
    sessionVersion++;
    refreshPromise = null;
    canRefresh = false;
    setAccessToken(null);
    await axios.post(`${API_URL}/auth/logout`, null, authRequest);
  },

  isAuthenticated() {
    // This indicates successful authentication only; it is not an authorization
    // decision and does not grant permission to access protected resources.
    return accessToken !== null;
  },

  canRefreshSession() {
    if (!canRefresh) return false;
    return document.cookie
      .split(";")
      .map((cookie) => cookie.trim())
      .some((cookie) => cookie === `${REFRESH_MARKER_COOKIE}=1`);
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },

  restoreSession() {
    // Never restore legacy tokens from localStorage: authentication is restored
    // by the refresh cookie, and the access token is rebuilt in memory.
    clearLegacyTokens();
    return this.getAccessToken();
  },

  async getAccessToken() {
    // Authentication: validate or refresh the access-token credential before
    // API calls. Each protected endpoint remains responsible for authorization.
    if (accessToken && !isExpired(accessToken)) return accessToken;
    if (!this.canRefreshSession()) return null;

    // Reuse one refresh request when several API calls need a token at once.
    if (!refreshPromise) {
      const version = sessionVersion;
      refreshPromise = (async () => {
        try {
          const { data } = await axios.post<TokenResponse>(
            `${API_URL}/auth/refresh`, null, authRequest,
          );
          if (version !== sessionVersion) return null;
          setAccessToken(data?.accessToken || null);
          return accessToken;
        } catch (error) {
          if (version === sessionVersion) {
            setAccessToken(null);
            if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
              canRefresh = false;
              clearRefreshMarker();
            }
          }
          return null;
        } finally {
          if (version === sessionVersion) refreshPromise = null;
        }
      })();
    }

    return refreshPromise;
  }
}

function isExpired(token: string) {
  try {
    const encoded = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(encoded)) as { exp?: number };
    return !payload.exp || payload.exp * 1000 <= Date.now() + 10_000;
  } catch {
    return true;
  }
}
