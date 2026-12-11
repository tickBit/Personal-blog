import axios, { AxiosError, AxiosHeaders, HttpStatusCode } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_CONNECTION_ERROR, authService } from "./authService";

describe("authService.login", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("keeps the access token in memory and requests credentials", async () => {
    const token = jwt(Math.floor(Date.now() / 1000) + 3600);
    const post = vi.spyOn(axios, "post").mockResolvedValue({
      status: HttpStatusCode.Ok,
      data: { accessToken: token },
    });

    const status = await authService.login("admin", "secret");

    expect(status).toBe(HttpStatusCode.Ok);
    expect(await authService.getAccessToken()).toBe(token);
    expect(localStorage.length).toBe(0);
    expect(post).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/login$/),
      { username: "admin", password: "secret" },
      { withCredentials: true, headers: { "X-Auth-Request": "1" } },
    );
  });

  it("returns the HTTP error status", async () => {
    vi.spyOn(axios, "post").mockRejectedValue(
      new AxiosError("Unauthorized", "ERR_BAD_REQUEST", undefined, undefined, {
        status: HttpStatusCode.Unauthorized,
        statusText: "Unauthorized",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      }),
    );

    await expect(authService.login("admin", "wrong-password")).resolves.toBe(
      HttpStatusCode.Unauthorized,
    );
  });

  it("returns a connection error code when the server cannot be reached", async () => {
    vi.spyOn(axios, "post").mockRejectedValue(new AxiosError("Network Error", "ERR_NETWORK"));

    await expect(authService.login("admin", "secret")).resolves.toBe(AUTH_CONNECTION_ERROR);
  });

  it("returns an internal-server error when login tokens are missing", async () => {
    vi.spyOn(axios, "post").mockResolvedValue({
      status: HttpStatusCode.Ok,
      data: {},
    });

    await expect(authService.login("admin", "secret")).resolves.toBe(
      HttpStatusCode.InternalServerError,
    );
  });

  it("returns an internal-server error for a non-Axios login failure", async () => {
    vi.spyOn(axios, "post").mockRejectedValue(new Error("Unexpected failure"));

    await expect(authService.login("admin", "secret")).resolves.toBe(
      HttpStatusCode.InternalServerError,
    );
  });
});

describe("authService session handling", () => {
  beforeEach(async () => {
    localStorage.clear();
    document.cookie = "blog-refreshable=1; Path=/";
    vi.restoreAllMocks();
    vi.spyOn(axios, "post").mockResolvedValueOnce({
      status: HttpStatusCode.Ok,
      data: { accessToken: jwt(1) },
    });
    await authService.login("admin", "secret");
  });

  it("discards legacy localStorage tokens and restores through the cookie", async () => {
    localStorage.setItem("blog_folio_access_token", "old-access");
    localStorage.setItem("blog_folio_refresh_token", "old-refresh");
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { accessToken: "new-access-token" } });
    await expect(authService.restoreSession()).resolves.toBe("new-access-token");
    expect(localStorage.getItem("blog_folio_access_token")).toBeNull();
    expect(localStorage.getItem("blog_folio_refresh_token")).toBeNull();
    expect(axios.post).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/auth\/refresh$/), null, expect.objectContaining({ withCredentials: true }),
    );
  });

  it("does not call refresh when the refresh marker is absent", async () => {
    vi.mocked(axios.post).mockClear();
    document.cookie = "blog-refreshable=; Max-Age=0; Path=/";

    await expect(authService.restoreSession()).resolves.toBeNull();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it("ignores an in-flight refresh response after logout", async () => {
    let finishRefresh!: (value: { data: { accessToken: string } }) => void;
    vi.mocked(axios.post)
      .mockImplementationOnce(() => new Promise((resolve) => { finishRefresh = resolve; }))
      .mockResolvedValueOnce({ status: HttpStatusCode.NoContent });
    const refresh = authService.getAccessToken();
    await authService.logout();
    finishRefresh({ data: { accessToken: "late-token" } });
    await expect(refresh).resolves.toBeNull();
    await expect(authService.getAccessToken()).resolves.toBeNull();
    expect(authService.isAuthenticated()).toBe(false);
    expect(axios.post).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/auth\/logout$/), null, expect.objectContaining({ withCredentials: true }),
    );
  });

  it("clears the authenticated state and notifies the UI when refresh fails", async () => {
    vi.mocked(axios.post).mockRejectedValueOnce(new AxiosError("Network Error", "ERR_NETWORK"));
    const listener = vi.fn();
    const unsubscribe = authService.subscribe(listener);
    await expect(authService.getAccessToken()).resolves.toBeNull();
    expect(authService.isAuthenticated()).toBe(false);
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
  });
});

function jwt(exp: number) {
  return `header.${btoa(JSON.stringify({ exp }))}.signature`;
}
