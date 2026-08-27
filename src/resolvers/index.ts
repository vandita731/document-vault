import { GraphQLScalarType, Kind } from "graphql";
import { collectionResolvers } from "./collection.resolver";
import { documentResolvers } from "./document.resolver";

const DateTime = new GraphQLScalarType({
  name: "DateTime",
  serialize(value: unknown) {
    if (value instanceof Date) {
      return value.toISOString();
    }
    if (typeof value === "string") {
      return new Date(value).toISOString();
    }
    throw new Error("DateTime cannot be serialized");
  },
  parseValue(value: unknown) {
    if (typeof value === "string" || typeof value === "number") {
      return new Date(value);
    }
    throw new Error("DateTime cannot be parsed");
  },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING) {
      return new Date(ast.value);
    }
    throw new Error("DateTime literal must be a string");
  },
});

export const resolvers = {
  DateTime,
  Query: {
    ...collectionResolvers.Query,
    ...documentResolvers.Query,
  },
  Mutation: {
    ...collectionResolvers.Mutation,
    ...documentResolvers.Mutation,
  },
  Collection: collectionResolvers.Collection,
  Document: documentResolvers.Document,
};
