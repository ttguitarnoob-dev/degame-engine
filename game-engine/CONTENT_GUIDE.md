# Beginner's Guide to Adding Game Content

This guide shows the normal workflow: add one typed TypeScript object file per content record, run the generator, and play it through `ScreenPortal`. You do not write a custom runtime function for each character or object.

## 1. Find the content folders

All authored records go under:

`src/content/records/`

You can create subfolders for organization, for example:

- `records/characters/` — one file per character.
- `records/scenes/` — one file per scene.
- `records/conversations/` — one file per conversation.
- `records/objects/` — one file per interactable object.
- `records/story/` — one file per story, objective, clue, item, relationship, or event.

Subfolders are optional. The generator discovers every `.ts` file below `records/`, in sorted path order. Each file must default-export exactly one content object. Do not edit `src/content/generated.ts`; it is generated.

## 2. Understand IDs and references

Every record has a permanent `id`, a `kind`, and a player-facing `name`. IDs are internal references: use lowercase kebab-case and do not change them casually after saves exist. Names and descriptions can change freely.

Reference other content by ID. For scene placements, include the target kind: `character:mira` or `interactable:notice-board`. The generator validates references across all discovered files, so related records can be authored in any file order.

## 3. Add a character

Create a file such as `records/characters/mira.ts`:

```ts
import type { CharacterDefinition } from "../../types.js";

const mira = {
  id: "mira",
  kind: "character",
  name: "Mira",
  description: "The night-shift keeper at the harbor.",
  sprite: "mira-idle",
  conversationIds: ["mira-first-meeting"],
  interactionLabel: "Talk to Mira",
  stats: { trust: 0 },
} satisfies CharacterDefinition;

export default mira;
```

`conversationIds` lists conversations that the engine may offer when Mira is interacted with. It checks them in order and starts the first whose conditions pass and whose non-repeatable history allows it.

The `sprite` value is an asset ID, not a file import. Register that ID in the game definition's `assets` object, mapping the ID to a URL/path served by the host. Keep visual files in the host's public/static asset area and reference them through that map.

## Required character folders and visual files

Keep each character and its images together:

```text
src/content/records/demo/characters/mira/
  character.ts
  portrait.svg
  sprite-sheet.svg
```

The character object requires `portrait` and `spriteSheet`:

```ts
portrait: "./portrait.svg",
spriteSheet: {
  src: "./sprite-sheet.svg",
  columns: 4,
  rows: 4,
  defaultAnimation: "idle-down",
  animations: {
    "idle-down": { from: 0, to: 0 },
    "walk-down": { from: 0, to: 3, speed: 8, loop: true },
  },
}
```

`columns` and `rows` describe the grid in the sheet. Animation frame numbers are zero-based. The portrait appears automatically in dialogue when that character speaks.

## 4. Add a conversation with branches

Create `records/conversations/mira-first-meeting.ts`:

```ts
import type { ConversationDefinition } from "../../types.js";

const conversation = {
  id: "mira-first-meeting",
  kind: "conversation",
  name: "A light on the pier",
  speakerIds: ["mira"],
  startNodeId: "opening",
  repeatable: true,
  nodes: [
    {
      id: "opening",
      speakerId: "mira",
      text: "You saw the lantern too? It was lit after the keeper went home.",
      choices: [
        { id: "ask-where", text: "Where did you see it?", nextNodeId: "location" },
        {
          id: "offer-help",
          text: "I'll look into it.",
          actions: [{ type: "set-flag", key: "offered_help", value: true }],
          nextNodeId: "thanks",
        },
      ],
    },
    {
      id: "location",
      speakerId: "mira",
      text: "At the old tide marker, beyond the north gate.",
      nextNodeId: "thanks",
    },
    { id: "thanks", speakerId: "mira", text: "Be careful around the water tonight." },
  ],
} satisfies ConversationDefinition;

export default conversation;
```

A conversation is a single content record, so its nodes and choices live inside that record. `startNodeId` must match one of its node IDs. `nextNodeId` must point to another node in the same conversation. Choices can contain conditions/actions; a choice is shown only when all its conditions pass. A node with choices waits for a choice; a node without choices advances with the portal's Continue button or closes at the end.

## 5. Add an interactable object

Create `records/objects/notice-board.ts`:

```ts
import type { InteractableDefinition } from "../../types.js";

const noticeBoard = {
  id: "notice-board",
  kind: "interactable",
  name: "Harbor notice board",
  sprite: "notice-board",
  prompt: "Read the notice",
  repeatable: true,
  effects: [
    {
      actions: [
        { type: "notify", message: "The north gate is closed until morning." },
        { type: "set-flag", key: "read_harbor_notice", value: true },
      ],
    },
  ],
} satisfies InteractableDefinition;

export default noticeBoard;
```

An effect runs when its conditions pass. A list of conditions is ANDed. Multiple effects let the same object respond differently as the story changes. An action can set a story flag, start a conversation, grant/remove an item, discover a clue, update an objective or relationship, change scenes, change a placed entity's state, or display a notification.

## 6. Place the character and object in a scene

Create one scene definition, e.g. `records/scenes/harbor-square.ts`:

```ts
import type { SceneDefinition } from "../../types.js";

const harbor = {
  id: "harbor-square",
  kind: "scene",
  name: "Harbor Square",
  tileSize: 16,
  width: 20,
  height: 14,
  background: "#203b4a",
  layers: [
    {
      id: "ground",
      width: 20,
      height: 14,
      data: Array(20 * 14).fill(0),
      collision: Array(20 * 14).fill(false),
    },
  ],
  spawns: [{ id: "arrival", x: 120, y: 112, facing: "down" }],
  entities: [
    { id: "mira-by-pier", target: "character:mira", x: 184, y: 120 },
    { id: "board-by-gate", target: "interactable:notice-board", x: 248, y: 120 },
  ],
} satisfies SceneDefinition;

export default harbor;
```

Scene width/height and layer dimensions are tile counts. Layer `data` is a row-major list with one number per tile (`-1` means empty; the current basic renderer draws non-negative entries as simple tinted tiles). Collision data is a boolean per tile; `true` blocks player movement. Spawn and entity coordinates are pixel positions. Scene placement IDs are unique inside that scene and are used to track per-playthrough entity state.

The game definition must set `startSceneId` and `startSpawnId` to valid IDs. The included sample game already starts in `harbor-square` at `arrival`. Add the scene exit references in the `exits` field if you connect multiple scenes; the portal activates an exit when the player enters its rectangle.

## Required scene folders and backgrounds

Keep each scene and its background together:

```text
src/content/records/demo/scenes/harbor/
  scene.ts
  background.svg
```

The scene object requires `backgroundImage: "./background.svg"`. The generator checks that the file exists and is beside the scene folder. Scene maps may still use the existing tile/layer/collision data; the background image is the visual scene backdrop.

## 7. Add a clue and story progression

Create one clue file, for example `records/story/lantern-clue.ts`:

```ts
import type { ClueDefinition } from "../../types.js";

const clue = {
  id: "lantern-clue",
  kind: "clue",
  name: "Fresh blue wax",
  description: "A warm drop of blue wax is stuck to the tide marker.",
  journalText: "The lantern was recently carried to the tide marker.",
} satisfies ClueDefinition;

export default clue;
```

Connect discovery to a condition/action on an interactable or dialogue choice:

```ts
{
  conditions: [{ type: "flag", key: "offered_help", equals: true }],
  actions: [{ type: "discover-clue", clueId: "lantern-clue" }],
}
```

Then define a story and an objective in separate files. The story lists its objective IDs. Each objective points back to its `storyId`; activation/completion conditions can check flags, clue discovery, items, objective status, or relationship values. For example:

```ts
const objective = {
  id: "find-the-tide-marker",
  kind: "objective",
  name: "Find the tide marker",
  storyId: "lantern-mystery",
  initialStatus: "available",
  completionConditions: [{ type: "discovered", clueId: "lantern-clue" }],
} satisfies ObjectiveDefinition;
```

Objective status is refreshed after engine actions. A discovered clue is also available to the simple journal panel. Stories can define initial flags that seed a new playthrough.

## 8. Add items, relationships, and events

- An `ItemDefinition` describes a stackable or unique inventory item, optional document text, use effects, and item combinations. Grant it with `give-item`; remove it with `remove-item`; gate content with `has-item`.
- A `RelationshipDefinition` binds numeric stats and min/max/initial values to a character. Use `change-relationship` actions and `relationship` conditions. Milestones run once when a stat reaches its threshold.
- An `EventDefinition` can react to scene entry, a specified game-time minute, or a flag changing. Conditions gate its actions; `once: true` prevents it from running again in that playthrough.

These systems currently have runtime state/action support, but dedicated inventory, relationship, and event-authoring UI is not included in the portal.

## 9. Generate, validate, and run

After adding the files:

1. Run `npm run content:generate` from the engine package. It finds all record files and checks object definitions/references, then rewrites `src/content/generated.ts`.
2. Run `npm run typecheck`. This catches TypeScript shape errors as well as graph validation failures.
3. Run `npm test` for the engine unit tests.
4. Run `npm run build` before installing the local package in the host. In the host page, render `<ScreenPortal />` to use the generated default content or pass a validated `ContentBundle`.
5. Play the scene: move with WASD/arrow keys; approach Mira or the notice board and press E, or use the visible accessible interaction button in the side panel.

If validation fails, fix the referenced record or ID in the authoring file, then rerun generation. Never patch the generated registry to work around an error.

## 10. What adding content should not require

For built-in record types and built-in actions, adding a new character, scene, dialogue, item, clue, relationship, story, objective, or event should require only new content files (and referenced asset files/configuration). You should not need to edit `GameEngine`, write a character-specific callback, or update a central import list. New kinds of behavior not covered by the built-in type/action unions still require an engine change; arbitrary code in content is intentionally unsupported.

## Custom React UI components

Static UI and interactive UI can be added as normal React components. Pass them through `ScreenPortal`:

```tsx
<ScreenPortal
  ui={{ statusBar: HealthBar, inventory: InventoryWindow }}
/>
```

Available slots are `hud`, `header`, `statusBar`, `dialogue`, `inventory`, and `overlay`. Every UI component receives `content`, `state`, and `engine`. This lets inventory buttons call `engine.useItem()` or `engine.combineItems()`, and health bars read `state.flags.health`. UI components are host code; use content files for records and engine state for game data.
