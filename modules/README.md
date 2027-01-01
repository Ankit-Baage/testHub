# Workspace boundaries

The role workspaces are peers: `admin`, `tech-lead`, and `tester`.

- A role workspace owns its navigation, pages, UI, and role-specific functionality.
- Each role owns its sidebar component and navigation definition. Shared sidebar primitives are only rendering building blocks, so each workspace can evolve its sidebar independently.
- A role workspace may import from itself and from `modules/shared` or app-wide shared layers such as `components/ui` and `lib`.
- A role workspace must not import UI or functionality from another role workspace.
- Route and app-shell entry points may select a workspace for the signed-in role. They are composition points, not workspace dependencies.
- Add shared behavior to `modules/shared` when more than one workspace needs it.

Run `npm run check:workspace-boundaries` to check that workspace source files do not import sibling role workspaces.
