# Sử Phả

Sử Phả ("history genealogy") is a Vietnamese-language website for learning world history through the
relationships between people, dynasties and events.

- **How are these two people related?** Pick any two and see their kinship and the chain that links them.
- **Family trees and relationship graphs** around any person or dynasty.
- **A timeline and events**, century by century.
- **Sources**: facts can carry citations and a confidence level, and disputed ones are marked.
- **A daily challenge**: connect two historical figures step by step.

## Tech

A pnpm monorepo, code-named `lineagraph`: a Next.js public site, a Vite + React admin app, and an Express API
on Postgres (Drizzle).

## Getting started

You need Node 22+, pnpm and Postgres.

```
pnpm install
cp .env.example .env     # fill in the values
pnpm db:migrate && pnpm db:seed && pnpm db:create-admin
pnpm dev:api             # then, in other terminals: pnpm dev:web, pnpm dev:admin
```

The site runs at http://localhost:3200 and the admin app at http://localhost:4100. Setup details, design,
deployment and operations are in [`docs/`](docs/README.md) (in Vietnamese).

## License

Data compiled by Sử Phả is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The
source code is private and has no open-source license.
