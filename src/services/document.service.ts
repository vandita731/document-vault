import type { Prisma } from "@prisma/client";
import { prisma } from "../db/client";
import { notFound } from "../utils/errors";
import {
  assertNonEmpty,
  decodeDocumentCursor,
  encodeDocumentCursor,
  normalizePageSize,
} from "../utils/validation";
import { findCollection } from "./collection.service";

export async function listDocuments(args: {
  collectionId?: string | null;
  search?: string | null;
  first?: number | null;
  after?: string | null;
}) {
  if (args.collectionId) {
    await findCollection(args.collectionId);
  }

  const take = normalizePageSize(args.first);
  const cursorId = args.after ? decodeDocumentCursor(args.after) : undefined;

  const where: Prisma.DocumentWhereInput = {};
  if (args.collectionId) {
    where.collectionId = args.collectionId;
  }
  if (args.search && args.search.trim().length > 0) {
    const term = args.search.trim();
    where.OR = [
      { title: { contains: term, mode: "insensitive" } },
      { content: { contains: term, mode: "insensitive" } },
    ];
  }

  if (cursorId) {
    const cursorRow = await prisma.document.findUnique({
      where: { id: cursorId },
    });
    if (!cursorRow) {
      throw notFound("Document cursor", cursorId);
    }
  }

  const rows = await prisma.document.findMany({
    where,
    take: take + 1,
    ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    orderBy: { id: "asc" },
  });

  const hasNextPage = rows.length > take;
  const page = hasNextPage ? rows.slice(0, take) : rows;
  const last = page[page.length - 1];

  return {
    edges: page.map((node) => ({
      cursor: encodeDocumentCursor(node.id),
      node,
    })),
    pageInfo: {
      hasNextPage,
      endCursor: last ? encodeDocumentCursor(last.id) : null,
    },
  };
}

export async function getDocumentById(id: string) {
  const document = await prisma.document.findUnique({ where: { id } });
  if (!document) {
    throw notFound("Document", id);
  }
  return document;
}

export async function createDocument(
  collectionId: string,
  title: string,
  content: string,
) {
  await findCollection(collectionId);
  return prisma.document.create({
    data: {
      collectionId,
      title: assertNonEmpty(title, "title"),
      content: assertNonEmpty(content, "content"),
    },
  });
}

export async function updateDocument(
  id: string,
  title?: string | null,
  content?: string | null,
) {
  await getDocumentById(id);

  const data: Prisma.DocumentUpdateInput = {};
  if (title !== undefined && title !== null) {
    data.title = assertNonEmpty(title, "title");
  }
  if (content !== undefined && content !== null) {
    data.content = assertNonEmpty(content, "content");
  }

  return prisma.document.update({
    where: { id },
    data,
  });
}

export async function deleteDocument(id: string) {
  await getDocumentById(id);
  await prisma.document.delete({ where: { id } });
  return true;
}

export async function moveDocument(id: string, toCollectionId: string) {
  await getDocumentById(id);
  await findCollection(toCollectionId);
  return prisma.document.update({
    where: { id },
    data: { collectionId: toCollectionId },
  });
}

export async function documentsForCollection(collectionId: string) {
  return prisma.document.findMany({
    where: { collectionId },
    orderBy: { createdAt: "asc" },
  });
}

export async function collectionForDocument(collectionId: string) {
  return findCollection(collectionId);
}
