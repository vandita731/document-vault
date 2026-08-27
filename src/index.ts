import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createSchema, createYoga } from "graphql-yoga";
import { prisma } from "./db/client";
import { resolvers } from "./resolvers";

const typeDefs = readFileSync(
  join(import.meta.dir, "schema/schema.graphql"),
  "utf8",
);

export const schema = createSchema({
  typeDefs,
  resolvers,
});

export const yoga = createYoga({
  schema,
  graphqlEndpoint: "/graphql",
});

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 4000);

  const server = Bun.serve({
    port,
    fetch: yoga.fetch.bind(yoga),
  });

  console.log(
    `document-vault GraphQL ready at http://localhost:${server.port}/graphql`,
  );

  async function shutdown() {
    server.stop();
    await prisma.$disconnect();
  }

  process.on("SIGINT", () => {
    void shutdown().then(() => process.exit(0));
  });
  process.on("SIGTERM", () => {
    void shutdown().then(() => process.exit(0));
  });
}
