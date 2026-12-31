# Narrative Exploration Game Engine --- Project Brief

## 1. Project vision

Build a reusable, data-driven top-down narrative game framework inside a
Next.js application, using **KAPLAY** for the game runtime and
**Prisma + PostgreSQL** for persistence.

The intended game is a **non-combat exploration and mystery walking
simulator**. Gameplay centers on exploring locations, finding clues,
examining objects, talking to characters, and uncovering connected story
plots.

The long-term goal is to finish the underlying framework so that
creating content is mostly a creative task. Adding a character, NPC,
scene, object, conversation, clue, or subplot should primarily involve
defining structured content and connecting it to existing systems---not
writing custom game logic.

The game will be publicly available on a website. There will be **no
user accounts or login system**.

## 2. Decisions made so far

  -----------------------------------------------------------------------
  Area                                Decision
  ----------------------------------- -----------------------------------
  Game format                         Top-down 2D narrative exploration /
                                      mystery game

  Combat                              No combat system

  Runtime                             KAPLAY

  Web application                     Next.js

  Database                            PostgreSQL through Prisma

  Visual direction                    Pixel art

  World construction                  Tile-based maps

  Movement                            Free movement

  Time                                A time system may exist for
                                      scripted events; no requirement for
                                      a full dynamic day/night simulation

  Content authoring                   Structured JSON/content files

  Visual editor                       Not planned initially; content will
                                      be defined through structured data

  Inventory                           Full inventory, including
                                      collecting, inspecting, and using
                                      items

  Game scope                          One large narrative game initially

  Accounts                            No login or user accounts

  Save access                         Players resume by pasting a save ID

  Save ownership                      Saves are independent of user
                                      accounts; there is no user-to-save
                                      relationship
  -----------------------------------------------------------------------

## 3. Core architecture

Keep the game definitions separate from each player's changing game
state.

### Content-definition layer

Version-controlled JSON/content files define the game itself:

-   Game configuration and metadata
-   Scenes, maps, tilesets, layers, and spawn points
-   Characters and NPCs
-   Dialogue and conversation branches
-   Interactable objects and triggers
-   Items, documents, and collectibles
-   Clues and evidence
-   Stories, subplots, quests, and objectives
-   Relationships and relationship-stat definitions
-   Events, conditions, and actions
-   Assets, animations, and audio references

These definitions describe what exists in the game and how it is
intended to behave.

### Runtime layer

KAPLAY and the game framework load and execute the definitions. The
runtime is responsible for:

-   Rendering and loading scenes
-   Player movement, collisions, and camera behavior
-   Spawning and managing characters and objects
-   Detecting interactions and triggers
-   Evaluating conditions
-   Executing actions
-   Running conversations and dialogue branches
-   Tracking the current in-memory game state
-   Applying saved state when a game is loaded

The engine should not contain game-specific knowledge. For example, it
should know how to load and interact with a character definition, rather
than contain custom logic for a particular named character.

### Persistence layer

Next.js API endpoints, Prisma, and PostgreSQL store and retrieve player
progress.

The save data should store the player's changes and progress, not
duplicate all the static game definitions.

## 4. Universal interaction and narrative model

A central design principle is a reusable **trigger → condition →
action** system.

1.  **Trigger:** Defines when something should happen. Examples include
    interacting with an object, entering an area, discovering a clue,
    starting a conversation, or completing an objective.
2.  **Condition:** Defines whether the event or action is allowed.
    Examples include possessing an item, having discovered a clue,
    having met a character, or having a relationship value above a
    threshold.
3.  **Action:** Defines what happens. Examples include starting
    dialogue, setting a story flag, adding an item, changing a
    relationship, unlocking a scene, or starting a subplot.

This system should be shared by characters, objects, scenes, dialogue,
and narrative progression. Content creators should be able to combine
existing triggers, conditions, and actions without writing custom code
for each interaction.

Actions should be extensible at the engine level, while remaining
reusable through content definitions.

## 5. Proposed schema inventory

The following is the initial planning inventory. It is not yet a
finalized Prisma or JSON schema. Some entries may ultimately be nested
definitions or share a common base structure.

### World and environment

-   Game
-   Scene
-   Map
-   Layer
-   Tile
-   Tileset
-   Spawn Point
-   Exit / Entrance
-   Region
-   Environment Object
-   Asset
-   Animation
-   Lighting / Atmosphere

### Characters

-   Character
-   NPC
-   Player
-   Character Appearance
-   Character Stats
-   Character Schedule
-   Character State
-   Character Spawn
-   Character Memory

A common character definition should support ordinary NPCs and important
story characters without requiring entirely separate character systems.

### Interactions

-   Interaction
-   Interaction Trigger
-   Interaction Target
-   Interaction Condition
-   Interaction Action
-   Interaction Option
-   Proximity Trigger
-   Area Trigger
-   Event Trigger
-   Interaction Prompt

Characters, doors, documents, photographs, computers, and other objects
should be able to use the same underlying interaction framework.

### Dialogue and conversations

-   Conversation
-   Dialogue Node
-   Dialogue Choice
-   Dialogue Branch
-   Dialogue Condition
-   Dialogue Action
-   Dialogue Speaker
-   Dialogue Sequence
-   Dialogue Context
-   Dialogue History

Dialogue should support branching choices, conditional lines,
prior-conversation checks, character knowledge, and actions that affect
the wider game state. Dialogue definitions should be separate from
character definitions; characters reference conversations rather than
containing all dialogue directly.

### Narrative and story

-   Story
-   Story Arc
-   Subplot
-   Quest / Objective
-   Story Event
-   Story Flag
-   Story Variable
-   Story Condition
-   Story Action
-   Clue
-   Evidence
-   Discovery
-   Journal Entry
-   Mystery / Case
-   Ending

A clue or other discovery should be able to trigger multiple
consequences, such as updating the journal, advancing a subplot,
changing a relationship, or unlocking dialogue.

### Relationships

-   Relationship
-   Relationship Stat
-   Relationship Event
-   Relationship Condition
-   Relationship Milestone

Relationship definitions should be separate from general character
stats. The system should support flexible values such as trust,
suspicion, friendship, respect, or familiarity.

### Inventory and collectibles

-   Item
-   Collectible
-   Inventory
-   Item Interaction
-   Item Combination
-   Item Requirement
-   Document
-   Key Item

Documents such as letters, photographs, and records may need a
specialized definition and presentation, rather than being treated only
as generic inventory items.

### Events and actions

-   Event
-   Trigger
-   Action
-   Condition
-   Action Sequence
-   Conditional Branch
-   Delayed Action
-   Event Listener

Potential reusable actions include starting or ending conversations,
unlocking dialogue, changing flags or variables, adding/removing items,
discovering clues, updating the journal, modifying relationships,
spawning/removing NPCs, changing scenes, playing animations or sounds,
and starting/completing objectives.

### Supporting systems

-   Audio
-   UI
-   Camera
-   Movement
-   Navigation / NPC pathfinding
-   Time
-   Schedule
-   Notifications
-   Localization
-   Accessibility
-   Analytics
-   Content Validation

Content validation should detect missing references and broken
connections before content is published or played.

## 6. Save-system decisions and proposal

### Account-free save model

A save represents one independent playthrough. It is not attached to a
user account, and there is no `User` model or user-to-save relationship.

A player resumes a playthrough by pasting its save ID into the website.
Starting another playthrough creates another independent save with a
different ID.

The save ID is therefore the player's means of locating and accessing
their save. Because there is no separate login, it should be generated
with high entropy, treated as a secret bearer credential, and protected
with rate limiting. A separate access token was discussed as a security
option, but the current stated experience is to use the save ID alone.

### Recommended database structure

Use one root `GameSave` record for each playthrough, with related
records for data that benefits from relational storage.

Proposed models:

  -----------------------------------------------------------------------
  Model                               Responsibility
  ----------------------------------- -----------------------------------
  `GameSave`                          Root save record: save ID, current
                                      scene, player position and
                                      direction, game time, versions,
                                      timestamps, and global state

  `SaveInventory`                     Items owned and quantities

  `SaveDiscovery`                     Clues, locations, documents, and
                                      other discoveries

  `SaveProgress`                      Story, subplot, quest, and
                                      objective status

  `SaveSceneState`                    Per-scene changes made during the
                                      playthrough

  `SaveDialogueHistory`               Dialogue nodes and conversations
                                      previously viewed

  `SaveRelationship`                  Per-character relationship values
  -----------------------------------------------------------------------

`SaveRelationship` can be introduced when the relationship system is
implemented. The initial model inventory can be kept small and expanded
as features are built.

### What belongs in the root save

Potential `GameSave` fields:

-   Internal database ID
-   Public save ID
-   Game identifier
-   Current scene identifier
-   Player position and facing direction
-   Current in-game time, if applicable
-   Global story flags and variables
-   Content version
-   Save schema version
-   Created, updated, and last-played timestamps
-   A revision number for conflict protection

### Relational data versus JSONB

Use relational tables for records with their own identity and lifecycle,
such as inventory entries, discoveries, progress, and dialogue history.

Use JSONB for flexible state that may vary by content, such as global
story flags, global variables, relationship-stat collections, and
scene-specific modifications.

Examples of global state include boolean flags such as `met_detective`
or `basement_unlocked`, and numerical variables such as elapsed days or
a suspicion level.

This avoids a giant opaque save blob while also avoiding a database
migration every time a new story variable or scene-specific property is
introduced.

### Scene state

Do not create a separate Prisma model for every scene.

Each scene has a static content definition and, when necessary, a
corresponding player-specific `SaveSceneState` record. The scene state
stores only changes made during that playthrough.

For example, a scene definition may contain a locked bookshelf and a
letter on a desk. The save only needs to record that the bookshelf is
unlocked and the letter has been collected.

When loading a scene:

1.  Load its static content definition.
2.  Retrieve the current save's scene state.
3.  Apply the saved changes to the scene.
4.  Restore the player at the saved position.

This allows scenes to gain new content without requiring a new database
model or a full scene copy in every save.

### Save operation

The runtime should maintain current state locally so gameplay does not
depend on a database round trip for every action.

When meaningful state changes occur, the client schedules a save. The
backend persists the necessary changes through Prisma and PostgreSQL,
preferably in a transaction when one action affects multiple records.

Save checkpoints should include scene transitions, completed
conversations, important discoveries, and objective completion.
Debounced autosaving can also capture ordinary changes. Do not rely only
on browser-close events, which are not guaranteed to run.

Use a revision number or equivalent concurrency control so overlapping
save requests cannot silently overwrite newer progress.

### Save compatibility and recovery

Plan for:

-   Save schema versioning
-   Content version tracking
-   Migrations for changed or renamed content identifiers
-   Stable IDs for every content definition
-   Database transactions for multi-part state changes
-   Recovery or backup strategy for interrupted or corrupted saves

Content IDs should be permanent identifiers, not display names. Renaming
a character should not break saves that refer to that character.

## 7. Suggested development sequence

Build the framework in layers and test each layer with a small example
mystery.

1.  **Foundation:** Next.js/KAPLAY integration, game initialization,
    asset loading, scene loading, tilemaps, player movement, collisions,
    and camera.
2.  **Entities and interactions:** Characters, NPCs, objects, targets,
    triggers, conditions, and actions.
3.  **Dialogue:** Conversations, nodes, choices, branches, conditions,
    and dialogue actions.
4.  **Narrative:** Story flags, variables, objectives, clues,
    discoveries, journal, and subplots.
5.  **Inventory and relationships:** Items, documents, collectibles,
    relationship values, and relationship conditions.
6.  **Persistence:** Anonymous save IDs, database persistence,
    autosaving, loading, versioning, and recovery.
7.  **Content tooling and validation:** Reusable definitions, reference
    validation, and eventually optional authoring tools.

A useful framework test would be a small mystery containing two scenes,
three NPCs, several clues, branching conversations, and one subplot. The
test is successful if the entire experience can be assembled through
content definitions without writing game-specific logic.

## 8. Open design questions

These topics have been identified but are not yet finalized:

-   Exact JSON content-file organization and schema validation approach.
-   Whether game content is bundled at build time or loaded from a
    content directory at runtime.
-   Exact Prisma field types, indexes, uniqueness constraints, and
    delete behavior.
-   Whether saves need multiple slots in the UI (the architecture can
    support multiple independent save IDs regardless).
-   Whether the save ID alone is sufficient for the desired
    privacy/security model, or whether an additional recovery credential
    is needed.
-   Exact autosave cadence and conflict-resolution behavior.
-   How content-version migrations will handle removed or substantially
    changed story content.
-   Final relationship-stat and subplot mechanics.
-   Exact tilemap and asset pipeline.
-   Whether a visual editor might be desirable in a later phase.

## 9. Guiding principle

The framework should make content creation primarily creative rather
than technical.

A content creator should eventually be able to define a character,
assign an appearance, place them in a scene, attach conversations,
configure interaction triggers, and connect story conditions and
actions---all without writing custom game logic.

The central architectural principle is to keep static content
definitions, runtime behavior, and player-specific persistence separate,
with a universal trigger → condition → action system connecting them.
