import axios, { HttpStatusCode } from "axios";

const API_URL = import.meta.env.VITE_API_URL ?? "";
const ACCESS_TOKEN_KEY = "blog_folio_access_token";
const REFRESH_TOKEN_KEY = "blog_folio_refresh_token";

type TokenResponse = {
  accessToken: string;
};

export const AUTH_CONNECTION_ERROR = 0;

let refreshPromise: Promise<string | null> | null = null;
let accessToken: string | null = null;
let sessionVersion = 0;
let canRefresh = true;
const listeners = new Set<() => void>();
const authRequest = { withCredentials: true, headers: { "X-Auth-Request": "1" } };

function setAccessToken(token: string | null) {
  accessToken = token;
  listeners.forEach((listener) => listener());
}

function clearLegacyTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export const authService = {
  async login(username: string, password: string): Promise<number> {
    try {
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
    sessionVersion++;
    refreshPromise = null;
    canRefresh = false;
    setAccessToken(null);
    await axios.post(`${API_URL}/auth/logout`, null, authRequest);
  },

  isAuthenticated() {
    return accessToken !== null;
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },

  restoreSession() {
    clearLegacyTokens();
    return this.getAccessToken();
  },

  async getAccessToken() {
    if (accessToken && !isExpired(accessToken)) return accessToken;
    if (!canRefresh) return null;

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
