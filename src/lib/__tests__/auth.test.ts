import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "../auth";

describe("Auth & Session Crypto Utilities", () => {
  it("hashes and verifies passwords safely with per-password random salts", () => {
    const h1 = hashPassword("my-secret-pw");
    const h2 = hashPassword("my-secret-pw");
    expect(h1).not.toBe(h2);
    expect(verifyPassword("my-secret-pw", h1)).toBe(true);
    expect(verifyPassword("my-secret-pw", h2)).toBe(true);
    expect(verifyPassword("wrong-pw", h1)).toBe(false);
    expect(verifyPassword("my-secret-pw", "malformed-hash")).toBe(false);
  });

  it("signs, verifies, and rejects tampered or expired session tokens", () => {
    const token = createSessionToken({ id: 7, username: "위키관리자", role: "admin" }, 3600);
    const parsed = verifySessionToken(token);
    expect(parsed).not.toBeNull();
    expect(parsed?.id).toBe(7);
    expect(parsed?.username).toBe("위키관리자");
    expect(parsed?.role).toBe("admin");

    // Tampered token must be rejected
    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifySessionToken(tampered)).toBeNull();

    // Expired token must be rejected
    const expired = createSessionToken({ id: 8, username: "만료유저", role: "user" }, -10);
    expect(verifySessionToken(expired)).toBeNull();
  });
});
