import { badInput } from "./errors";

const SLUG_PATTERN = /^[a-z0-9-]+$/;

export function assertNonEmpty(value: string, field: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw badInput(`${field} must not be empty`);
  }
  return trimmed;
}

export function assertSlug(slug: string): string {
  const trimmed = slug.trim();
  if (!SLUG_PATTERN.test(trimmed)) {
    throw badInput("slug must match /^[a-z0-9-]+$/");
  }
  return trimmed;
}

export function decodeDocumentCursor(cursor: string): string {
  try {
    const decoded = Buffer.from(cursor, "base64").toString("utf8").trim();
    if (decoded.length === 0) {
      throw new Error("empty");
    }
    return decoded;
  } catch {
    throw badInput("after must be a valid base64-encoded document id cursor");
  }
}

export function encodeDocumentCursor(id: string): string {
  return Buffer.from(id, "utf8").toString("base64");
}

export function normalizePageSize(first: number | null | undefined): number {
  if (first == null) {
    return 20;
  }
  if (!Number.isInteger(first) || first < 1) {
    throw badInput("first must be a positive integer");
  }
  return Math.min(first, 100);
}
