# document-vault

Backend-only GraphQL API for collections of documents. Built with Bun, GraphQL Yoga (schema-first), Prisma, and PostgreSQL.

## Setup

From this directory:

```bash
docker compose up -d && bun install && bunx prisma migrate dev && bun run dev
```

Then open [http://localhost:4000/graphql](http://localhost:4000/graphql).

If Postgres is already running from a previous `docker compose up`, skip that part:

```bash
bun install && bunx prisma migrate dev && bun run dev
```

Default database URL (also in `.env.example`):

```
DATABASE_URL="postgresql://vault:vault@localhost:5432/document_vault?schema=public"
```

Copy `.env.example` to `.env` if you need to change it.

**Prerequisite:** Docker Desktop must be installed and running so `docker` / `docker compose` is on your PATH. This project expects the Compose service on port 5432 with user `vault`, password `vault`, and database `document_vault`.

## Tests

Unit tests mock Prisma and do not need a database:

```bash
bun test
```

Integration tests talk to Postgres. They use `.env.test` (`schema=test` on the same database) so they stay isolated from local playground data.

```bash
cp .env.example .env.test
# then point DATABASE_URL at schema=test, for example:
# postgresql://vault:vault@localhost:5432/document_vault?schema=test

bunx prisma migrate deploy
bun run test:integration
```

Or run both:

```bash
bun run test:all
```

## Example operations

Paste these into the Yoga playground.

Create a collection:

```graphql
mutation {
  createCollection(name: "Engineering", slug: "engineering") {
    id
    name
    slug
    createdAt
  }
}
```

Create a document (replace the collection id):

```graphql
mutation {
  createDocument(
    collectionId: "REPLACE_ME"
    title: "API notes"
    content: "Schema-first GraphQL with cursor pagination."
  ) {
    id
    title
    collectionId
  }
}
```

List collections and load one with its documents:

```graphql
query {
  collections {
    id
    name
    slug
  }
}

query {
  collection(id: "REPLACE_ME") {
    id
    name
    documents {
      id
      title
      content
    }
  }
}
```

Cursor-paginated documents, optional search:

```graphql
query {
  documents(collectionId: "REPLACE_ME", search: "notes", first: 2) {
    edges {
      cursor
      node {
        id
        title
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}

query {
  documents(collectionId: "REPLACE_ME", first: 2, after: "REPLACE_CURSOR") {
    edges {
      cursor
      node {
        id
        title
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

Update, move, and delete:

```graphql
mutation {
  updateDocument(id: "REPLACE_ME", title: "Updated notes") {
    id
    title
    content
    updatedAt
  }
}

mutation {
  moveDocument(id: "REPLACE_ME", toCollectionId: "OTHER_COLLECTION_ID") {
    id
    collectionId
  }
}

mutation {
  deleteDocument(id: "REPLACE_ME")
}
```

## Validation

Errors are `GraphQLError`s with `extensions.code`:

- `BAD_USER_INPUT` — empty/whitespace `title` or `content`; `slug` not matching `^[a-z0-9-]+$`
- `NOT_FOUND` — unknown collection or document id
- `CONFLICT` — duplicate collection slug
