import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "../types";
import { GuestProvider } from "../context/GuestContext";
import { STORAGE_KEY } from "../consts/auth";
import PostReader from "./PostReader";

vi.mock("@/services/authService", () => ({
  authService: {
    isAuthenticated: () => false,
  },
}));

const post: Post = {
  id: "42",
  slug: "reader-test",
  title: "Reader test",
  excerpt: "Reader excerpt",
  body: "First paragraph\n> Quoted text\n**Bold text**",
  tags: ["testing", "reader"],
  coverImage: "https://example.com/cover.jpg",
  createdAt: "2026-10-19T10:00:00.000Z",
  updatedAt: "2026-10-20T10:00:00.000Z",
  emojis: [0.5, 0, 0, 0, 0, 0, 0],
};

describe("PostReader", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders post metadata, cover image, tags, and formatted body", () => {
    render(
      <GuestProvider>
        <PostReader
          post={{ ...post, emojis: [...post.emojis] }}
          deleteConfirm={false}
          onCancelDelete={vi.fn()}
          onReaction={vi.fn().mockResolvedValue(200)}
          onDeleteReactions={vi.fn()}
          onGetEmojiAmounts={vi.fn().mockResolvedValue([1, 0, 0, 0, 0, 0, 0])}
          onSetAmountEmoji={vi.fn().mockResolvedValue(200)}
        />
      </GuestProvider>,
    );

    expect(screen.getByRole("heading", { name: "Reader test" })).toBeVisible();
    expect(screen.getByText("Reader excerpt")).toBeVisible();
    expect(screen.getByText("testing")).toBeVisible();
    expect(screen.getByText("First paragraph")).toBeVisible();
    expect(screen.getByText("Quoted text")).toBeVisible();
    expect(screen.getByText("Bold text")).toBeVisible();
    expect(screen.getByRole("img", { name: "Reader test" })).toBeVisible();
  });

  it("renders single and double asterisks as React emphasis elements", () => {
    const { container } = render(
      <GuestProvider>
        <PostReader
          post={{ ...post, body: "Plain *italic* and **bold** text", emojis: [...post.emojis] }}
          deleteConfirm={false}
          onCancelDelete={vi.fn()}
          onReaction={vi.fn().mockResolvedValue(200)}
          onDeleteReactions={vi.fn()}
          onGetEmojiAmounts={vi.fn().mockResolvedValue([1, 0, 0, 0, 0, 0, 0])}
          onSetAmountEmoji={vi.fn().mockResolvedValue(200)}
        />
      </GuestProvider>,
    );

    expect(container.querySelector("em")).toHaveTextContent("italic");
    expect(container.querySelector("strong")).toHaveTextContent("bold");
  });

  it("supports edit and delete confirmation actions", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const onCancelDelete = vi.fn();

    render(
      <GuestProvider>
        <PostReader
          post={{ ...post, emojis: [...post.emojis] }}
          onEdit={onEdit}
          onDelete={onDelete}
          deleteConfirm
          onCancelDelete={onCancelDelete}
          onReaction={vi.fn().mockResolvedValue(200)}
          onDeleteReactions={vi.fn()}
          onGetEmojiAmounts={vi.fn().mockResolvedValue([1, 0, 0, 0, 0, 0, 0])}
          onSetAmountEmoji={vi.fn().mockResolvedValue(200)}
        />
      </GuestProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Edit Post" }));
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onEdit).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledOnce();
    expect(onCancelDelete).toHaveBeenCalledOnce();
  });

  it("opens consent before a guest reaction is confirmed", async () => {
    const user = userEvent.setup();

    render(
      <GuestProvider>
        <PostReader
          post={{ ...post, emojis: [...post.emojis] }}
          deleteConfirm={false}
          onCancelDelete={vi.fn()}
          onReaction={vi.fn().mockResolvedValue(200)}
          onDeleteReactions={vi.fn()}
          onGetEmojiAmounts={vi.fn().mockResolvedValue([1, 0, 0, 0, 0, 0, 0])}
          onSetAmountEmoji={vi.fn().mockResolvedValue(200)}
        />
      </GuestProvider>,
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    const reaction = screen.getAllByText("😄")[0];
    await user.click(reaction);

    expect(screen.getByRole("dialog", { name: /reaction storage/i })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /älä salli/i }));
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(reaction);
    await user.click(screen.getByRole("button", { name: /salli ja jatka/i }));
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByText("Confirm action")).toBeVisible();
  });
});
