export type ContentKind =
  | "game"
  | "scene"
  | "character"
  | "conversation"
  | "interactable"
  | "item"
  | "clue"
  | "story"
  | "objective"
  | "relationship"
  | "event";

export interface ContentBase<K extends ContentKind = ContentKind> {
  id: string;
  kind: K;
  name: string;
  description?: string;
  version?: number;
}

export type EntityReference<K extends ContentKind = ContentKind> = `${K}:${string}`;
export type Scalar = string | number | boolean | null;

export type ConditionDefinition =
  | { type: "always" }
  | { type: "flag"; key: string; equals?: Scalar }
  | { type: "has-item"; itemId: string; quantity?: number }
  | { type: "discovered"; clueId: string }
  | { type: "objective-status"; objectiveId: string; status: ObjectiveStatus }
  | { type: "relationship"; characterId: string; stat: string; operator: ">" | ">=" | "=" | "<=" | "<"; value: number }
  | { type: "all"; conditions: ConditionDefinition[] }
  | { type: "any"; conditions: ConditionDefinition[] }
  | { type: "not"; condition: ConditionDefinition };

export type ActionDefinition =
  | { type: "set-flag"; key: string; value: Scalar }
  | { type: "give-item"; itemId: string; quantity?: number }
  | { type: "remove-item"; itemId: string; quantity?: number }
  | { type: "discover-clue"; clueId: string }
  | { type: "start-objective"; objectiveId: string }
  | { type: "complete-objective"; objectiveId: string }
  | { type: "set-objective-status"; objectiveId: string; status: ObjectiveStatus }
  | { type: "change-relationship"; characterId: string; stat: string; amount: number }
  | { type: "set-scene-entity-state"; entityId: string; state: Record<string, Scalar> }
  | { type: "start-conversation"; conversationId: string }
  | { type: "change-scene"; sceneId: string; spawnId?: string }
  | { type: "notify"; message: string; tone?: "info" | "success" | "warning" };

export interface EffectDefinition {
  conditions?: ConditionDefinition[];
  actions: ActionDefinition[];
}

export interface SpawnPointDefinition {
  id: string;
  x: number;
  y: number;
  facing?: "up" | "down" | "left" | "right";
}

export interface TileLayerDefinition {
  id: string;
  width: number;
  height: number;
  /** Row-major tile indices; -1 is an empty tile. */
  data: number[];
  collision?: boolean[];
}

export interface SceneEntityPlacement {
  id: string;
  target: EntityReference<"character" | "interactable">;
  x: number;
  y: number;
  properties?: Record<string, Scalar>;
}

export interface SceneVisualFields {
  backgroundImage: ImageAsset;
}

export interface SceneDefinition extends ContentBase<"scene">, SceneVisualFields {
  tileSize: number;
  width: number;
  height: number;
  tileset?: string;
  layers: TileLayerDefinition[];
  spawns: SpawnPointDefinition[];
  entities: SceneEntityPlacement[];
  exits?: Array<{ id: string; x: number; y: number; width: number; height: number; sceneId: string; spawnId: string }>;
  music?: string;
}

export interface CharacterVisualFields {
  portrait: ImageAsset;
  spriteSheet: SpriteSheetDefinition;
}

export interface CharacterDefinition extends ContentBase<"character">, CharacterVisualFields {
  conversationIds: string[];
  interactionLabel?: string;
  stats?: Record<string, number>;
  schedule?: Array<{ at: number; sceneId: string; x: number; y: number }>;
}

export interface DialogueChoiceDefinition {
  id: string;
  text: string;
  conditions?: ConditionDefinition[];
  actions?: ActionDefinition[];
  nextNodeId?: string;
}

export interface DialogueNodeDefinition {
  id: string;
  speakerId?: string;
  text: string;
  choices?: DialogueChoiceDefinition[];
  nextNodeId?: string;
  actions?: ActionDefinition[];
}

export interface ConversationDefinition extends ContentBase<"conversation"> {
  speakerIds: string[];
  startNodeId: string;
  nodes: DialogueNodeDefinition[];
  conditions?: ConditionDefinition[];
  onStart?: ActionDefinition[];
  onEnd?: ActionDefinition[];
  repeatable?: boolean;
}

export interface InteractableDefinition extends ContentBase<"interactable"> {
  sprite?: string;
  prompt: string;
  effects: EffectDefinition[];
  repeatable?: boolean;
}

export interface ItemDefinition extends ContentBase<"item"> {
  icon?: string;
  usable?: boolean;
  stackable?: boolean;
  maxStack?: number;
  useEffects?: EffectDefinition[];
  combinationIds?: string[];
  combinations?: Array<{ withItemId: string; consume?: string[]; effects: EffectDefinition[] }>;
  document?: { title: string; body: string; asset?: string };
}

export interface ClueDefinition extends ContentBase<"clue"> {
  journalText: string;
  evidenceIds?: string[];
  discoveryEffects?: ActionDefinition[];
}

export type ObjectiveStatus = "locked" | "available" | "active" | "completed" | "failed";
export interface ObjectiveDefinition extends ContentBase<"objective"> {
  storyId: string;
  initialStatus?: ObjectiveStatus;
  activationConditions?: ConditionDefinition[];
  completionConditions?: ConditionDefinition[];
  onStart?: ActionDefinition[];
  onComplete?: ActionDefinition[];
  prerequisites?: string[];
}

export interface StoryDefinition extends ContentBase<"story"> {
  objectiveIds: string[];
  initialFlags?: Record<string, Scalar>;
  endingConditions?: Array<{ id: string; label: string; conditions: ConditionDefinition[] }>;
}

export interface RelationshipDefinition extends ContentBase<"relationship"> {
  characterId: string;
  stats: Record<string, { min: number; max: number; initial: number }>;
  milestones?: Array<{ stat: string; atLeast: number; actions: ActionDefinition[] }>;
}

export interface EventDefinition extends ContentBase<"event"> {
  trigger: { type: "scene-enter"; sceneId?: string } | { type: "time"; at: number } | { type: "flag-changed"; key: string };
  conditions?: ConditionDefinition[];
  actions: ActionDefinition[];
  once?: boolean;
}

export interface GameDefinition extends ContentBase<"game"> {
  contentVersion: string;
  saveSchemaVersion: number;
  startSceneId: string;
  startSpawnId: string;
  tileSize: number;
  playerSprite?: string;
  assets?: Record<string, string>;
  settings?: { movementSpeed?: number; interactionDistance?: number; locale?: string };
}

export type AnyContentDefinition =
  | GameDefinition
  | SceneDefinition
  | CharacterDefinition
  | ConversationDefinition
  | InteractableDefinition
  | ItemDefinition
  | ClueDefinition
  | StoryDefinition
  | ObjectiveDefinition
  | RelationshipDefinition
  | EventDefinition;

export type ContentByKind<K extends ContentKind> = Extract<AnyContentDefinition, { kind: K }>;

export interface ContentBundle {
  game: GameDefinition;
  scenes: SceneDefinition[];
  characters: CharacterDefinition[];
  conversations: ConversationDefinition[];
  interactables: InteractableDefinition[];
  items: ItemDefinition[];
  clues: ClueDefinition[];
  stories: StoryDefinition[];
  objectives: ObjectiveDefinition[];
  relationships: RelationshipDefinition[];
  events: EventDefinition[];
}

export type ImageAsset = string | { src: string; width?: number; height?: number };

export interface SpriteSheetDefinition {
  src: ImageAsset;
  columns: number;
  rows: number;
  animations?: Record<string, { from: number; to: number; speed?: number; loop?: boolean; pingpong?: boolean }>;
  defaultAnimation?: string;
}
