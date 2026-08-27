import * as documentService from "../services/document.service";

export const documentResolvers = {
  Query: {
    documents: (
      _: unknown,
      args: {
        collectionId?: string | null;
        search?: string | null;
        first?: number | null;
        after?: string | null;
      },
    ) => documentService.listDocuments(args),
  },
  Mutation: {
    createDocument: (
      _: unknown,
      args: { collectionId: string; title: string; content: string },
    ) =>
      documentService.createDocument(
        args.collectionId,
        args.title,
        args.content,
      ),
    updateDocument: (
      _: unknown,
      args: { id: string; title?: string | null; content?: string | null },
    ) => documentService.updateDocument(args.id, args.title, args.content),
    deleteDocument: (_: unknown, args: { id: string }) =>
      documentService.deleteDocument(args.id),
    moveDocument: (
      _: unknown,
      args: { id: string; toCollectionId: string },
    ) => documentService.moveDocument(args.id, args.toCollectionId),
  },
  Document: {
    collection: (parent: { collectionId: string }) =>
      documentService.collectionForDocument(parent.collectionId),
  },
};
