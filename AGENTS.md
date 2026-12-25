# AGENTS.md

## Language

- **Code is in English:** identifiers, comments, file and folder names. Use `camelCase` for
  functions and variables, `PascalCase` for components, types and classes, and `kebab-case` for
  files and folders, except where the framework forces a name (`page.tsx`) or a component file
  matches its export (`Dashboard.tsx`).
- **Text shown to users is in Vietnamese:** titles, labels, buttons, error messages.
- **`docs/` is written in Vietnamese,** with English file names.
- **Names:** the repo and packages are `lineagraph` (`@lineagraph/core`, ...). "Sử Phả" is only the
  product name users see; never use it for a directory or package.

## Lint and format

- `eslint.config.js` and `.prettierrc` at the root are the source of truth for the whole
  workspace. Write new code Prettier-clean; ESLint does not check formatting.
- Prefix intentionally unused variables and arguments with `_`.
- Merge imports from the same module, keep them at the top, and leave one blank line after them.
- **Don't run `lint`, `typecheck` or `build` after every change;** the user runs them. Run them only
  when something is genuinely uncertain (e.g. a risky refactor) or when asked.

## Commits

Unless the user says otherwise, when asked to commit:

- Stage every change (`git add -A`) and make exactly one commit.
- The commit message is two short sentences and nothing else: no bullet list, no trailers.

## React component props

Declare a named `type Props` right above the component, never an inline object type. This includes
Next.js `page.tsx` and `layout.tsx`. In a file with several components, name each one
`<ComponentName>Props`.

```tsx
type Props = { label: string; value: string };
export function Field({ label, value }: Props) {
  /* ... */
}
```

## Agent instruction files

- This file and `CLAUDE.md` (which only imports it) are the only ones. Don't create others in
  `apps/*` or `packages/*`; add a section here instead.
- Keep `agentRules: false` in `apps/web/next.config.ts`; without it, `next dev` generates a nested
  pair.

## Design docs

Start at [`docs/README.md`](docs/README.md). Before changing the structure, read `docs/design.md`
and `docs/services-and-ui.md`; before changing the UI, read `docs/theme.md`. Keep the docs in sync
with the code.
