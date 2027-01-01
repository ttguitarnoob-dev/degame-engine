# Narrative Game Engine

A copy-in, content-driven top-down narrative exploration engine for TypeScript/React hosts. It pairs a KAPLAY canvas with a typed TypeScript content library, a small deterministic gameplay state machine, and a server-only Prisma persistence adapter.

> **Implementation status:** this is the first working foundation, not yet a production-complete implementation of every system in the project brief. Typed content discovery, validation, scene rendering, movement, basic collisions, interaction, branching dialogue, story objectives, clues, inventory actions, save snapshots, and a Prisma store contract are implemented. The limits section lists systems that still need implementation or host-side integration.

## Design principles

1. **Definitions are not saves.** Version-controlled content describes the game. Runtime state stores a playthrough's changes.
2. **Content is data, not code.** A character, scene, dialogue, item, clue, or objective is a plain typed object. Content cannot run arbitrary callbacks.
3. **Stable IDs connect records.** References use IDs, not display names. Renaming a character does not require changing all references.
4. **Built-in behavior is composable.** Interaction, dialogue, and progression use conditions and actions, dispatched by the engine.
5. **The browser and database are separate.** KAPLAY and React run in the browser. Prisma and database credentials remain server-only.
6. **Authoring is one file per record.** Add a file under `src/content/records/`; the generator discovers it, validates the complete content graph, and emits the registry. Do not edit the generated registry.

## Package layout

- `src/index.ts` — browser-facing public API, including `ScreenPortal`, runtime types, validator, and generated content.
- `src/content/types.ts` — TypeScript definitions for the supported content records, conditions, and actions.
- `src/content/validate.ts` — runtime/build-time structural and cross-reference validation.
- `src/content/records/` — sample authored records. Each file default-exports one object using `satisfies <DefinitionType>`.
- `src/content/generated.ts` — generated registry. Do not edit; `npm run content:generate` overwrites it.
- `src/runtime/ScreenPortal.tsx` — React client component and KAPLAY bootstrap/cleanup.
- `src/runtime/engine.ts` and `logic.ts` — game-agnostic state, interaction, condition/action, dialogue, event, inventory, and objective logic.
- `src/runtime/save.ts` — versioned save snapshot creation and parsing.
- `src/server/` — server-only generic persistence adapter, store contracts, and revision-conflict handling. Import only from the `@degame/narrative-engine/server` entry point on the server.
- `prisma/GameSave.prisma` — model fragment for the consuming application's Prisma schema.
- `scripts/generate-content.ts` — finds, imports, validates, and registers content files.
- `tests/` — unit tests for the current implemented foundation.

## Install in a Next.js host

Use Node.js 20 or newer for development/build tooling.

Build the engine before adding it as a local package dependency. For a sibling host project, from this package run `npm install` and `npm run build`; from the host run `npm install ../game-engine` (adjust the relative path). The peer dependencies are React and KAPLAY; Zod is a runtime dependency. If the host does not already have KAPLAY, install a compatible `kaplay` peer version.

In a client page or component, import `ScreenPortal` from the package root and render it. Import `@degame/narrative-engine/styles.css` from the host's global stylesheet entry (for Next.js App Router, typically `app/globals.css` imported by the root layout). For Next.js App Router, make the page/component a client component (or load the portal with `dynamic(..., { ssr: false })` if your chosen Next.js/KAPLAY setup requires browser-only loading). The portal is already marked `use client`.

The component can use the generated sample content by default. To use the host's bundled content, pass the validated `content` bundle prop. The engine sources are TypeScript; if you copy source instead of consuming the built package, add the engine's CSS to the host's global stylesheet entry and ensure TypeScript includes the copied source.

Authored records are added to the engine copy's `src/content/records/`, then the package is rebuilt and reinstalled/linked by the host. A host should import the browser UI from the root (or `/portal`), pure game APIs from `/runtime`, and definitions from `/content`. The server action example at [examples/next-app/game-actions.ts](examples/next-app/game-actions.ts) imports Prisma once and uses only `/content`, `/runtime`, and `/server`; it never imports the portal.

## Content authoring and build pipeline

Every file under `src/content/records/**/*.ts` must default-export one content definition. The exported object should use `satisfies`, which checks its type but does not add runtime wrappers or a performance cost. Example pattern:

```ts
import type { CharacterDefinition } from "../../types.js";

const keeper = {
  id: "keeper",
  kind: "character",
  name: "Keeper",
  conversationIds: ["keeper-greeting"],
} satisfies CharacterDefinition;

export default keeper;
```

Run `npm run content:generate` after adding/removing records to regenerate the static imports. `npm run typecheck` and `npm run build` both run generation and validation first. The generator executes in Node at development/build time; the browser receives ordinary bundled JavaScript objects and does not scan the filesystem at runtime.

TypeScript's `satisfies` annotations are erased and do not slow gameplay. Authored content itself is bundled as data: this is straightforward for a small/medium game, but a very large dialogue corpus or tilemap collection will increase the client bundle. This first version does not yet lazy-load content by scene; keep large raw maps and media as external assets and split content bundles before the game grows substantially.

Validation currently checks record base fields, the single-game requirement, required kind-specific fields, scene map/collision dimensions, duplicate placement IDs, conversation node links and start nodes, and references among scenes, characters, conversations, stories, objectives, relationships, items, clues, and actions. Errors identify the record and path. TypeScript catches malformed object shapes during typecheck; the validator catches graph and data errors TypeScript alone cannot see.

For the detailed authoring walkthrough, see [CONTENT_GUIDE.md](CONTENT_GUIDE.md).

## Supported content model

All types live in `src/content/types.ts` and are exported from the package root and `/content` entry point.

- **Game:** ID, content/save versions, start scene/spawn, tile size, optional player sprite/assets, and movement/interaction settings.
- **Scene:** dimensions in tiles, tile size, optional background/tileset label/music, row-major layers, collision grids, spawn points, placed characters/interactables, and scene exits.
- **Character:** display data, optional sprite/portrait, interaction label, conversation references, basic stats, and schedule records.
- **Conversation:** speaker references, start node, dialogue nodes, linked choices, conditions, node/choice actions, start/end actions, and repeatability.
- **Interactable:** prompt and one or more conditional effects.
- **Item:** icon, stack configuration, use effects, document content, and item-combination definitions.
- **Clue:** journal text, evidence references, and discovery actions.
- **Story/Objectives:** initial flags, objective membership, activation/completion conditions, prerequisites, and start/complete actions.
- **Relationship:** per-character numeric stat ranges and one-shot threshold milestones.
- **Event:** scene-entry, time, or flag-change trigger, conditions, actions, and optional once-only behavior.

A reference is usually a plain string ID in the field documented by its type. Scene placements use `"character:<id>"` or `"interactable:<id>"`.

### Condition definitions

Built-in conditions include `always`, `flag`, `has-item`, `discovered`, `objective-status`, `relationship`, and recursive `all`, `any`, and `not` groups. Conditions in a list are ANDed.

### Action definitions

Built-in actions include setting flags; giving/removing items; discovering clues; starting/completing/changing objective status; changing a relationship; setting scene-entity state; starting conversations; changing scenes; and showing notifications. Actions and conditions are allowlisted discriminated unions. Arbitrary JavaScript is not a content action.

## Runtime and React portal

`ScreenPortal` initializes KAPLAY after mount and calls `quit()` and removes browser listeners on cleanup. It loads scene-declared asset paths from `game.assets`, uses sprites referenced by ID where configured, and otherwise draws colored placeholder geometry. `stretch` and letterboxing let KAPLAY adapt to the host layout.

Current controls are WASD/arrow keys to move and E to interact with the nearest placement within `interactionDistance`. Collision grids on scene layers block movement by tile. The component includes a simple HTML HUD for location, interaction prompts, branching dialogue choices, notices, journal entries, objective statuses, inventory/document reading, item-use/combination buttons, and relationship values. HTML controls are keyboard-focusable; the canvas itself remains a visual game surface.

The `GameEngine` can also be created without React for tests or host-specific UI. It exposes subscriptions, movement state updates, interactions, dialogue navigation, item use/combination, clue discovery, objective refresh, scene changes, time advancement, and scheduled character-location lookup. `findTilePath` provides a simple four-direction BFS navigation helper.

## Saves and Prisma / Next.js boundary

The runtime exports `createSaveSnapshot(content, state)` and `parseSaveSnapshot(value, content)`. Snapshots include the game ID, content version, save-schema version, and persistent runtime state; transient notices are omitted. Parsing validates shape, game ID, matching content/save-schema versions, and referenced scene, item, clue, objective, and dialogue IDs. **Content-version migrations and recovery of removed IDs are not implemented yet:** a changed content version currently produces a clear incompatibility error, so do not ship a new content version to existing saves until a migration path has been added.

The `/server` entry exports `SaveService` and `createPrismaSaveStore(prisma)`. This adapter takes the host's generated Prisma client structurally and uses `GameSave` create/load/atomic `updateMany` compare-and-swap. It does not import a generated client or environment variables. `prisma/GameSave.prisma` is a model fragment to add to the host schema; the host owns migrations and database lifecycle.

A Next.js app should have one server-action module that imports the Prisma singleton from the app's one Prisma module and constructs the store/service. Client components call those server actions; they never import the Prisma adapter. Server actions should accept and return serializable values, validate incoming state with `parseSaveSnapshot`, and convert save conflicts/missing records into safe application errors. High-entropy save IDs are bearer credentials: rate-limit create/load/save calls, avoid logging IDs, use HTTPS, and consider a separate recovery credential if saves are sensitive. Database backups and retention are host responsibilities.

Copy [examples/next-app/game-actions.ts](examples/next-app/game-actions.ts) into the host's server-only actions folder, adjust only its `@/lib/prisma` path, add the model from `prisma/GameSave.prisma` to the host schema, and run the host's normal Prisma migration workflow. No Prisma client is generated or configured inside this engine folder.

The store performs atomic revision checks, but this package does not create Next server actions automatically: Next.js requires those wrappers to live in the host app. `ScreenPortal` exposes `onCheckpoint(snapshot)` for scene changes and meaningful progression updates; the host uses that callback with its server action and current save ID/revision. Player movement is available through `onStateChange` but does not trigger a save on every movement update. The host still owns initial save creation, load/resume, debounce/retry behavior, and keeping the latest revision.

## Commands and tests

- `npm install` — install package development/runtime dependencies.
- `npm run content:generate` — discover and validate records, then write the generated registry.
- `npm run typecheck` — generate content and run strict TypeScript checking.
- `npm test` — run Vitest.
- `npm run build` — generate/validate content, emit ESM and declarations into `dist/`, then copy the portal stylesheet.

The current tests exercise the sample scene, Mira's branching conversation, the notice-board effect, unresolved references, clue/objective state, and save snapshot parsing. They are not yet a substitute for browser, Next.js, or PostgreSQL integration tests.

## Current limitations and next implementation steps

This version intentionally provides working foundations without pretending every inventory item in the project brief is complete:

- Placeholder geometry is used unless a single sprite ID/path is configured. Tile atlas parsing, animated sprites, audio playback, lighting, and full Tiled map import are not yet implemented. `tileset` and `music` are currently metadata fields.
- Collision grids support static blocking only. Regions/proximity triggers, NPC autonomous movement/schedule application, pathfinding integration, and advanced event timing need further runtime wiring. The BFS helper is standalone.
- The HUD is intentionally basic: it does not yet include polished item grids, drag/drop, document modal layouts, relationship graphs, objective tracking widgets, localization catalog loading, or configurable accessibility preferences. Core state/actions and a usable first-pass panel exist for inventory, documents, relationships, objectives, journal, and notifications.
- Content migrations between versions, multiple save slots UI, autosave/debounce policy, retry/recovery, and real PostgreSQL integration tests are not included.
- The action/condition registries are built-in unions; a public plugin-registration mechanism for custom action kinds is not implemented.
- Analytics is intentionally only an adapter interface; nothing tracks or transmits data by default.

The next sensible milestone is to integrate the package into a real Next.js host, add a small set of actual art/tilemap assets, and verify client/server boundaries and Prisma actions against that host before expanding authoring features.

## Scene and character visual assets

A scene definition must include `backgroundImage`, and a character definition must include both `portrait` and `spriteSheet`. Visual files must be placed beside the TypeScript record in entity folders:

```text
src/content/records/demo/scenes/harbor/
  scene.ts
  background.svg

src/content/records/demo/characters/mira/
  character.ts
  portrait.svg
  sprite-sheet.svg
```

Within an entity record, reference local files with `./background.svg`, `./portrait.svg`, or `./sprite-sheet.svg`. The content generator verifies that the file exists and stays inside that entity folder, then emits static imports. Supported formats are SVG, PNG, JPG, JPEG, and WebP. A character sprite sheet declares `columns`, `rows`, optional named animations, and a `defaultAnimation`. KAPLAY receives the sheet, slices it into frames, and plays the default animation. The portrait is shown alongside the speaker in the dialogue window.

## Custom React UI slots

`ScreenPortal` accepts `ui` containing React components for `header`, `statusBar`, `dialogue`, `inventory`, `hud`, or `overlay`. Components receive `{ content, state, engine }`; dialogue components also receive `dialogue`. Static components and interactive components are both supported—an inventory window may call `engine.useItem()` or `engine.combineItems()`, while a health bar may read `state.flags.health`.

Example:

```tsx
<ScreenPortal ui={{ statusBar: HealthBar, inventory: InventoryWindow }} />
```

Examples are in `examples/ui/HealthBar.tsx` and `examples/ui/InventoryWindow.tsx`. UI components are presentation code in the host app/package; they are never persisted as game content or sent through the server save model.
