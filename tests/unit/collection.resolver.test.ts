import { beforeEach, describe, expect, mock, test } from "bun:test";

const collectionFindMany = mock(() => Promise.resolve([] as unknown[]));
const collectionFindUnique = mock(() => Promise.resolve(null as unknown));
const collectionCreate = mock(() => Promise.resolve({} as unknown));

mock.module("../../src/db/client", () => ({
  prisma: {
    collection: {
      findMany: collectionFindMany,
      findUnique: collectionFindUnique,
      create: collectionCreate,
    },
  },
}));

import { GraphQLError } from "graphql";
import { collectionResolvers } from "../../src/resolvers/collection.resolver";

const now = new Date("2026-08-27T00:00:00.000Z");

function sampleCollection(overrides: Record<string, unknown> = {}) {
  return {
    id: "col_1",
    name: "Specs",
    slug: "specs",
    createdAt: now,
    updatedAt: now,
    documents: [],
    ...overrides,
  };
}

describe("collectionResolvers", () => {
  beforeEach(() => {
    collectionFindMany.mockReset();
    collectionFindUnique.mockReset();
    collectionCreate.mockReset();
  });

  test("collections returns all collections", async () => {
    const rows = [sampleCollection()];
    collectionFindMany.mockResolvedValueOnce(rows);

    const result = await collectionResolvers.Query.collections();

    expect(result).toEqual(rows);
    expect(collectionFindMany).toHaveBeenCalledTimes(1);
  });

  test("collection returns a collection with documents", async () => {
    const row = sampleCollection({
      documents: [{ id: "doc_1", title: "A", content: "body" }],
    });
    collectionFindUnique.mockResolvedValueOnce(row);

    const result = await collectionResolvers.Query.collection(null, {
      id: "col_1",
    });

    expect(result).toEqual(row);
    expect(collectionFindUnique).toHaveBeenCalledWith({
      where: { id: "col_1" },
      include: { documents: { orderBy: { createdAt: "asc" } } },
    });
  });

  test("collection throws NOT_FOUND for a missing id", async () => {
    collectionFindUnique.mockResolvedValueOnce(null);

    try {
      await collectionResolvers.Query.collection(null, { id: "missing" });
      throw new Error("expected NOT_FOUND");
    } catch (error) {
      expect(error).toBeInstanceOf(GraphQLError);
      expect((error as GraphQLError).extensions.code).toBe("NOT_FOUND");
    }
  });

  test("createCollection persists a valid collection", async () => {
    const created = sampleCollection();
    collectionCreate.mockResolvedValueOnce(created);

    const result = await collectionResolvers.Mutation.createCollection(null, {
      name: " Specs ",
      slug: "specs",
    });

    expect(result).toEqual(created);
    expect(collectionCreate).toHaveBeenCalledWith({
      data: { name: "Specs", slug: "specs" },
    });
  });

  test("createCollection rejects an invalid slug", async () => {
    try {
      await collectionResolvers.Mutation.createCollection(null, {
        name: "Specs",
        slug: "Not Valid",
      });
      throw new Error("expected BAD_USER_INPUT");
    } catch (error) {
      expect(error).toBeInstanceOf(GraphQLError);
      expect((error as GraphQLError).extensions.code).toBe("BAD_USER_INPUT");
      expect(collectionCreate).not.toHaveBeenCalled();
    }
  });
});
