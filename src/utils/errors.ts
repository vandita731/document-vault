import { GraphQLError } from "graphql";

export type ErrorCode =
  | "BAD_USER_INPUT"
  | "NOT_FOUND"
  | "CONFLICT";

export function appError(message: string, code: ErrorCode): GraphQLError {
  return new GraphQLError(message, {
    extensions: { code },
  });
}

export function notFound(entity: string, id: string): GraphQLError {
  return appError(`${entity} not found: ${id}`, "NOT_FOUND");
}

export function badInput(message: string): GraphQLError {
  return appError(message, "BAD_USER_INPUT");
}

export function conflict(message: string): GraphQLError {
  return appError(message, "CONFLICT");
}
