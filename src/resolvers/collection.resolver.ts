import * as collectionService from "../services/collection.service";

export const collectionResolvers = {
  Query: {
    collections: () => collectionService.listCollections(),
    collection: (_: unknown, args: { id: string }) =>
      collectionService.getCollectionById(args.id),
  },
  Mutation: {
    createCollection: (_: unknown, args: { name: string; slug: string }) =>
      collectionService.createCollection(args.name, args.slug),
  },
  Collection: {
    documents: (parent: { id: string; documents?: unknown[] }) => {
      if (parent.documents) {
        return parent.documents;
      }
      return collectionService.getCollectionById(parent.id).then(
        (collection) => collection.documents,
      );
    },
  },
};
