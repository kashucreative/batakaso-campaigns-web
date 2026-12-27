# batakaso.com: project instructions

The owner's global rules (`~/.claude/CLAUDE.md`) apply here in full, including
when to use subagents and how to keep token use down. This file only adds what
is specific to this repository.

## Checks for this project

There is no test runner or linter. The targeted checks are:

- `pnpm -s typecheck`
- `pnpm -s build` when the change touches imports, assets or routing
- a look at the affected page in the browser at the widths the change can
  affect (the dev server is `pnpm dev`)

See `README.md` for the structure of the site and where new work goes.
