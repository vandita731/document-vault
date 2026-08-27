import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { yoga } from "../../src/index";
import { prisma } from "../../src/db/client";

async function graphql<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<{ data?: T; errors?: Array<{ message: string; extensions?: { code?: string } }> }> {
  const response = await yoga.fetch("http://localhost/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  return response.json() as Promise<{
    data?: T;
    errors?: Array<{ message: string; extensions?: { code?: string } }>;
  }>;
}

describe("documents integration", () => {
  beforeAll(async () => {
    await prisma.$connect();
    await prisma.document.deleteMany();
    await prisma.collection.deleteMany();
  });

  afterAll(async () => {
    await prisma.document.deleteMany();
    await prisma.collection.deleteMany();
    await prisma.$disconnect();
  });

  test("creates, searches, paginates, and deletes documents", async () => {
    const createdCollection = await graphql<{
      createCollection: { id: string; slug: string };
    }>(
      `mutation ($name: String!, $slug: String!) {
        createCollection(name: $name, slug: $slug) { id name slug }
      }`,
      { name: "Engineering", slug: "engineering" },
    );

    expect(createdCollection.errors).toBeUndefined();
    const collectionId = createdCollection.data?.createCollection.id;
    expect(collectionId).toBeTruthy();

    const titles = ["Alpha notes", "Beta notes", "Gamma notes"];
    const documentIds: string[] = [];

    for (const title of titles) {
      const created = await graphql<{
        createDocument: { id: string; title: string };
      }>(
        `mutation ($collectionId: ID!, $title: String!, $content: String!) {
          createDocument(collectionId: $collectionId, title: $title, content: $content) {
            id
            title
          }
        }`,
        {
          collectionId,
          title,
          content: `${title} body`,
        },
      );
      expect(created.errors).toBeUndefined();
      documentIds.push(created.data!.createDocument.id);
    }

    const searched = await graphql<{
      documents: {
        edges: Array<{ node: { title: string } }>;
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
      };
    }>(
      `query ($collectionId: ID, $search: String, $first: Int) {
        documents(collectionId: $collectionId, search: $search, first: $first) {
          edges { cursor node { id title } }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { collectionId, search: "Beta", first: 10 },
    );

    expect(searched.errors).toBeUndefined();
    expect(searched.data?.documents.edges.map((edge) => edge.node.title)).toEqual([
      "Beta notes",
    ]);

    const page1 = await graphql<{
      documents: {
        edges: Array<{ cursor: string; node: { title: string } }>;
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
      };
    }>(
      `query ($collectionId: ID, $first: Int) {
        documents(collectionId: $collectionId, first: $first) {
          edges { cursor node { title } }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { collectionId, first: 2 },
    );

    expect(page1.data?.documents.edges).toHaveLength(2);
    expect(page1.data?.documents.pageInfo.hasNextPage).toBe(true);

    const page2 = await graphql<{
      documents: {
        edges: Array<{ node: { title: string } }>;
        pageInfo: { hasNextPage: boolean };
      };
    }>(
      `query ($collectionId: ID, $first: Int, $after: String) {
        documents(collectionId: $collectionId, first: $first, after: $after) {
          edges { node { title } }
          pageInfo { hasNextPage }
        }
      }`,
      {
        collectionId,
        first: 2,
        after: page1.data?.documents.pageInfo.endCursor,
      },
    );

    expect(page2.data?.documents.edges).toHaveLength(1);
    expect(page2.data?.documents.pageInfo.hasNextPage).toBe(false);

    const deleted = await graphql<{ deleteDocument: boolean }>(
      `mutation ($id: ID!) { deleteDocument(id: $id) }`,
      { id: documentIds[0] },
    );
    expect(deleted.data?.deleteDocument).toBe(true);

    const remaining = await prisma.document.count();
    expect(remaining).toBe(2);

    const missing = await graphql(
      `mutation ($id: ID!) { deleteDocument(id: $id) }`,
      { id: documentIds[0] },
    );
    expect(missing.errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
  });
});
