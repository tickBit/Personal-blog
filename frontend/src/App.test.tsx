import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "./types";
import { GuestProvider} from "./context/GuestContext";
import { STORAGE_KEY } from "./consts/auth";
import App from "./App";

const { readPosts, login, postNew, isAuthenticated, setAuthenticated } = vi.hoisted(() => {
  let authenticated = false;
  return {
    readPosts: vi.fn(),
    login: vi.fn(),
    postNew: vi.fn(),
    isAuthenticated: () => authenticated,
    setAuthenticated: (value: boolean) => { authenticated = value; },
  };
});

vi.mock("./services/postService", () => ({
  postService: {
    readPosts,
    deletePost: vi.fn(),
    deleteAllReactions: vi.fn(),
    reactToPost: vi.fn(),
    getAmountOfEmojis: vi.fn(),
    postAmountOfEmoji: vi.fn(),
    postNew,
  },
}));

vi.mock("./services/authService", () => ({
  AUTH_CONNECTION_ERROR: 0,
  authService: {
    isAuthenticated,
    subscribe: () => () => {},
    restoreSession: vi.fn(),
    login,
    logout: vi.fn(),
  },
}));

const post: Post = {
  id: "42",
  slug: "app-test",
  title: "App test post",
  excerpt: "Loaded by App",
  body: "App test body",
  tags: ["app"],
  createdAt: "2026-10-19T10:00:00.000Z",
  updatedAt: "2026-10-19T10:00:00.000Z",
  emojis: [0, 0, 0, 0, 0, 0, 0],
};

describe("App", () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    readPosts.mockReset();
    login.mockReset();
    postNew.mockReset();
    setAuthenticated(false);
    window.history.pushState({}, "", "/");
  });

  it("loads and renders posts in the list view", async () => {
    readPosts.mockResolvedValue({
      data: {
        content: [post],
        totalElements: 1,
      },
    });

    render(
      <GuestProvider>
        <App />
      </GuestProvider>,
    );

    await waitFor(() => expect(readPosts).toHaveBeenCalled());
    expect(await screen.findByText("App test post")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("opens a newly created post when the save response contains a numeric id", async () => {
    const user = userEvent.setup();
    const createdPost = {
      ...post,
      id: 43 as unknown as string,
      slug: "new-app-test-post",
      title: "Newly created post",
      body: "This post should open right away.",
      tags: ["as", "as"],
      emojis: undefined as unknown as number[],
    };
    setAuthenticated(true);
    readPosts.mockResolvedValue({ data: { content: [], totalElements: 0 } });
    postNew.mockResolvedValue(createdPost);

    render(
      <GuestProvider>
        <App />
      </GuestProvider>,
    );

    await user.click(await screen.findByRole("button", { name: /New Post/i }));
    await user.type(screen.getByPlaceholderText("The title of your post"), createdPost.title);
    await user.type(screen.getByPlaceholderText("A short teaser for the post…"), createdPost.excerpt);
    await user.type(screen.getByPlaceholderText("Write the full post here…"), createdPost.body);
    await user.click(screen.getByRole("button", { name: "Publish Post" }));

    const newPostButton = await screen.findByRole("button", { name: /Newly created post/ });
    await user.click(newPostButton);

    expect(await screen.findByText("This post should open right away.")).toBeVisible();
  });

  it("removes the saved reaction identifier without reopening consent", async () => {
    const user = userEvent.setup();
    localStorage.setItem(STORAGE_KEY, "e0f0b20b-f4af-4e8d-a2e4-c8c7d7aebc43-42");
    readPosts.mockResolvedValue({ data: { content: [post], totalElements: 1 } });

    render(
      <GuestProvider>
        <App />
      </GuestProvider>,
    );

    const settings = await screen.findByText(/reaction settings/i);
    expect(settings.closest("details")).not.toHaveAttribute("open");
    await user.click(settings);
    expect(settings.closest("details")).toHaveAttribute("open");
    await user.click(screen.getByRole("button", { name: /remove reaction identifier/i }));

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.queryByRole("button", { name: /remove reaction identifier/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders the login view for the admin route", () => {
    window.history.pushState({}, "", "/admin/login");

    render(
      <GuestProvider>
        <App />
      </GuestProvider>,
    );

    expect(screen.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  it("shows a fetch error and clears posts when loading fails", async () => {
    readPosts.mockResolvedValue(500);

    render(
      <GuestProvider>
        <App />
      </GuestProvider>,
    );

    expect(await screen.findByText("Could not fetch the posts.")).toBeVisible();
    expect(screen.getByText("No posts.")).toBeVisible();
  });

  it("shows an invalid-credentials error after an unauthorized login", async () => {
    const user = userEvent.setup();
    login.mockResolvedValue(401);
    window.history.pushState({}, "", "/admin/login");

    render(
      <GuestProvider>
        <App />
      </GuestProvider>,
    );

    await user.type(screen.getByLabelText("Username"), "admin");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Invalid username or password.")).toBeVisible();
  });

  it("shows a connection error after login cannot reach the server", async () => {
    const user = userEvent.setup();
    login.mockResolvedValue(0);
    window.history.pushState({}, "", "/admin/login");

    render(
      <GuestProvider>
        <App />
      </GuestProvider>,
    );

    await user.type(screen.getByLabelText("Username"), "admin");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Could not connect to the server.")).toBeVisible();
  });

  it("shows a temporary-service error for login server failures", async () => {
    const user = userEvent.setup();
    login.mockResolvedValue(503);
    window.history.pushState({}, "", "/admin/login");

    render(
      <GuestProvider>
        <App />
      </GuestProvider>,
    );

    await user.type(screen.getByLabelText("Username"), "admin");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Login service is temporarily unavailable.")).toBeVisible();
  });
});
