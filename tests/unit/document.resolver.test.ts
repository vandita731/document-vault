import { beforeEach, describe, expect, mock, test } from "bun:test";

const collectionFindUnique = mock(() => Promise.resolve(null as unknown));
const documentFindMany = mock(() => Promise.resolve([] as unknown[]));
const documentFindUnique = mock(() => Promise.resolve(null as unknown));
const documentCreate = mock(() => Promise.resolve({} as unknown));
const documentUpdate = mock(() => Promise.resolve({} as unknown));
const documentDelete = mock(() => Promise.resolve({} as unknown));

mock.module("../../src/db/client", () => ({
  prisma: {
    collection: {
      findUnique: collectionFindUnique,
    },
    document: {
      findMany: documentFindMany,
      findUnique: documentFindUnique,
      create: documentCreate,
      update: documentUpdate,
      delete: documentDelete,
    },
  },
}));

import { GraphQLError } from "graphql";
import { documentResolvers } from "../../src/resolvers/document.resolver";

const now = new Date("2026-08-27T00:00:00.000Z");

function sampleCollection() {
  return {
    id: "col_1",
    name: "Specs",
    slug: "specs",
    createdAt: now,
    updatedAt: now,
  };
}

function sampleDocument(overrides: Record<string, unknown> = {}) {
  return {
    id: "doc_1",
    title: "Alpha",
    content: "hello",
    collectionId: "col_1",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("documentResolvers", () => {
  beforeEach(() => {
    collectionFindUnique.mockReset();
    documentFindMany.mockReset();
    documentFindUnique.mockReset();
    documentCreate.mockReset();
    documentUpdate.mockReset();
    documentDelete.mockReset();
  });

  test("createDocument writes to an existing collection", async () => {
    collectionFindUnique.mockResolvedValueOnce(sampleCollection());
    const created = sampleDocument();
    documentCreate.mockResolvedValueOnce(created);

    const result = await documentResolvers.Mutation.createDocument(null, {
      collectionId: "col_1",
      title: " Alpha ",
      content: " hello ",
    });

    expect(result).toEqual(created);
    expect(documentCreate).toHaveBeenCalledWith({
      data: {
        collectionId: "col_1",
        title: "Alpha",
        content: "hello",
      },
    });
  });

  test("createDocument rejects whitespace-only title", async () => {
    collectionFindUnique.mockResolvedValueOnce(sampleCollection());

    try {
      await documentResolvers.Mutation.createDocument(null, {
        collectionId: "col_1",
        title: "   ",
        content: "body",
      });
      throw new Error("expected BAD_USER_INPUT");
    } catch (error) {
      expect(error).toBeInstanceOf(GraphQLError);
      expect((error as GraphQLError).extensions.code).toBe("BAD_USER_INPUT");
      expect(documentCreate).not.toHaveBeenCalled();
    }
  });

  test("createDocument throws NOT_FOUND for a missing collection", async () => {
    collectionFindUnique.mockResolvedValueOnce(null);

    try {
      await documentResolvers.Mutation.createDocument(null, {
        collectionId: "missing",
        title: "Alpha",
        content: "hello",
      });
      throw new Error("expected NOT_FOUND");
    } catch (error) {
      expect(error).toBeInstanceOf(GraphQLError);
      expect((error as GraphQLError).extensions.code).toBe("NOT_FOUND");
    }
  });

  test("updateDocument updates title and content", async () => {
    const existing = sampleDocument();
    documentFindUnique.mockResolvedValueOnce(existing);
    const updated = sampleDocument({ title: "Beta", content: "world" });
    documentUpdate.mockResolvedValueOnce(updated);

    const result = await documentResolvers.Mutation.updateDocument(null, {
      id: "doc_1",
      title: "Beta",
      content: "world",
    });

    expect(result).toEqual(updated);
    expect(documentUpdate).toHaveBeenCalledWith({
      where: { id: "doc_1" },
      data: { title: "Beta", content: "world" },
    });
  });

  test("deleteDocument returns true", async () => {
    documentFindUnique.mockResolvedValueOnce(sampleDocument());
    documentDelete.mockResolvedValueOnce(sampleDocument());

    const result = await documentResolvers.Mutation.deleteDocument(null, {
      id: "doc_1",
    });

    expect(result).toBe(true);
    expect(documentDelete).toHaveBeenCalledWith({ where: { id: "doc_1" } });
  });

  test("moveDocument points at another collection", async () => {
    documentFindUnique.mockResolvedValueOnce(sampleDocument());
    collectionFindUnique.mockResolvedValueOnce({
      ...sampleCollection(),
      id: "col_2",
    });
    const moved = sampleDocument({ collectionId: "col_2" });
    documentUpdate.mockResolvedValueOnce(moved);

    const result = await documentResolvers.Mutation.moveDocument(null, {
      id: "doc_1",
      toCollectionId: "col_2",
    });

    expect(result).toEqual(moved);
    expect(documentUpdate).toHaveBeenCalledWith({
      where: { id: "doc_1" },
      data: { collectionId: "col_2" },
    });
  });

  test("documents uses cursor pagination", async () => {
    const first = sampleDocument({ id: "doc_1" });
    const second = sampleDocument({ id: "doc_2", title: "Beta" });
    const extra = sampleDocument({ id: "doc_3", title: "Gamma" });
    collectionFindUnique.mockResolvedValueOnce(sampleCollection());
    documentFindMany.mockResolvedValueOnce([first, second, extra]);

    const result = await documentResolvers.Query.documents(null, {
      collectionId: "col_1",
      first: 2,
    });

    expect(documentFindMany).toHaveBeenCalledWith({
      where: { collectionId: "col_1" },
      take: 3,
      orderBy: { id: "asc" },
    });
    expect(result.pageInfo.hasNextPage).toBe(true);
    expect(result.edges).toHaveLength(2);
    expect(result.edges[0]?.node.id).toBe("doc_1");
    expect(result.pageInfo.endCursor).toBe(
      Buffer.from("doc_2", "utf8").toString("base64"),
    );
  });
});
