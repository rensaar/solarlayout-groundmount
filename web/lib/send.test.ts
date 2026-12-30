// @vitest-environment jsdom
import { getToken } from "@clerk/nextjs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { lastTold, read, readQuietly, sent, tell } from "./send";

vi.mock("@clerk/nextjs", () => ({ getToken: vi.fn() }));

/** A session token that ends in this many seconds. */
const token = (left: number) =>
  `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + left }))}.s`;
const cookie = (value: string) => {
  document.cookie = `__session=${value}`;
};
const save = vi.fn(async (text: string) => `saved ${text}`);

beforeEach(() => {
  vi.useFakeTimers();
  tell(undefined);
  save.mockClear();
  cookie(token(60));
});
afterEach(() => vi.useRealTimers());

it("waits for a new token when the old one has ended, then sends once", async () => {
  cookie(token(-30));
  vi.mocked(getToken).mockImplementation(async () => {
    expect(save).not.toHaveBeenCalled();
    cookie(token(60));
    return token(60);
  });
  await expect(sent(save)("notes")).resolves.toBe("saved notes");
  expect(save).toHaveBeenCalledTimes(1);
  expect(lastTold()).toBeUndefined();
});

it("sends nothing for a person who is signed out, and tells them", async () => {
  cookie(token(-30));
  vi.mocked(getToken).mockResolvedValue(null);
  await expect(sent(save)("notes")).resolves.toBeUndefined();
  expect(save).not.toHaveBeenCalled();
  expect(lastTold()).toBe("signedOut");
});

it("tells a person who waits for Clerk in vain", async () => {
  cookie(token(-30));
  vi.mocked(getToken).mockReturnValue(new Promise(() => {}));
  const answer = sent(save)("notes");
  await vi.advanceTimersByTimeAsync(10_000);
  await expect(answer).resolves.toBeUndefined();
  expect(save).not.toHaveBeenCalled();
  expect(lastTold()).toBe("unreachable");
});

it("never sends a failed action again, and a failed read after it says nothing more", async () => {
  const lost = vi.fn(() => Promise.reject(new Error("no connection")));
  await expect(sent(lost)()).resolves.toBeUndefined();
  expect(lost).toHaveBeenCalledTimes(1);
  await read(lost)();
  expect(lastTold()).toBe("unknown");
});

it("tells nobody of a read that they can do without", async () => {
  const lost = vi.fn(() => Promise.reject(new Error("no connection")));
  await expect(readQuietly(lost)()).resolves.toBeUndefined();
  cookie(token(-30));
  vi.mocked(getToken).mockResolvedValue(null);
  await expect(readQuietly(lost)()).resolves.toBeUndefined();
  expect(lost).toHaveBeenCalledTimes(1);
  expect(lastTold()).toBeUndefined();
});
