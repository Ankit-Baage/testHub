import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  avatarExtensionForMime,
  avatarMimeForPath,
  avatarUrlForUser,
  detectImageMimeFromBytes,
  resolveAvatarAbsolutePath,
} from "../../lib/data/avatar-paths";

describe("avatar path and format helpers", () => {
  it("maps allowed MIME types and extensions", () => {
    expect(avatarExtensionForMime("image/png")).toBe(".png");
    expect(avatarExtensionForMime("image/jpeg")).toBe(".jpg");
    expect(avatarExtensionForMime("image/webp")).toBe(".webp");
    expect(avatarExtensionForMime("image/gif")).toBe(".gif");
    expect(avatarExtensionForMime("image/svg+xml")).toBeNull();

    expect(avatarMimeForPath("data/uploads/avatars/abc.png")).toBe("image/png");
    expect(avatarMimeForPath("data/uploads/avatars/abc.jpeg")).toBe("image/jpeg");
    expect(avatarMimeForPath("data/uploads/avatars/abc.webp")).toBe("image/webp");
    expect(avatarMimeForPath("data/uploads/avatars/abc.gif")).toBe("image/gif");
  });

  it("detects valid raster image magic bytes and rejects non-images", () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
    const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const svgText = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>");

    expect(detectImageMimeFromBytes(png)).toBe("image/png");
    expect(detectImageMimeFromBytes(jpg)).toBe("image/jpeg");
    expect(detectImageMimeFromBytes(gif)).toBe("image/gif");
    expect(detectImageMimeFromBytes(webp)).toBe("image/webp");
    expect(detectImageMimeFromBytes(svgText)).toBeNull();
  });

  it("guards avatar path resolution against traversal", () => {
    const valid = resolveAvatarAbsolutePath("data/uploads/avatars/sample-id.png");
    expect(valid).toBe(path.join(process.cwd(), "data", "uploads", "avatars", "sample-id.png"));

    expect(resolveAvatarAbsolutePath("data/uploads/sample-id.png")).toBeNull();
    expect(resolveAvatarAbsolutePath("../secret.png")).toBeNull();
    expect(resolveAvatarAbsolutePath("data/uploads/avatars/../secret.png")).toBeNull();
    expect(resolveAvatarAbsolutePath("data/uploads/avatars/sub/file.png")).toBeNull();
    expect(resolveAvatarAbsolutePath("data/uploads/avatars/")).toBeNull();
  });

  it("builds cache-busted avatar API URLs", () => {
    expect(avatarUrlForUser(7, null)).toBeNull();
    expect(avatarUrlForUser(7, "data/uploads/avatars/a.png")).toBe("/api/profile/avatar/7");
    const ts = new Date("2026-12-01T00:00:00.000Z");
    expect(avatarUrlForUser(7, "data/uploads/avatars/a.png", ts)).toBe(
      `/api/profile/avatar/7?v=${ts.getTime()}`,
    );
  });
});
