import { Prisma } from "@prisma/client";
import { prisma } from "../db/client";
import { conflict, notFound } from "../utils/errors";
import { assertNonEmpty, assertSlug } from "../utils/validation";

function isUniqueConstraint(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function listCollections() {
  return prisma.collection.findMany({
    orderBy: { createdAt: "asc" },
  });
}

export async function getCollectionById(id: string) {
  const collection = await prisma.collection.findUnique({
    where: { id },
    include: { documents: { orderBy: { createdAt: "asc" } } },
  });

  if (!collection) {
    throw notFound("Collection", id);
  }

  return collection;
}

export async function findCollection(id: string) {
  const collection = await prisma.collection.findUnique({ where: { id } });
  if (!collection) {
    throw notFound("Collection", id);
  }
  return collection;
}

export async function createCollection(name: string, slug: string) {
  const safeName = assertNonEmpty(name, "name");
  const safeSlug = assertSlug(slug);

  try {
    return await prisma.collection.create({
      data: { name: safeName, slug: safeSlug },
    });
  } catch (error) {
    if (isUniqueConstraint(error)) {
      throw conflict(`slug already exists: ${safeSlug}`);
    }
    throw error;
  }
}
