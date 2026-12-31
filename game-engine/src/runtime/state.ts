import type { ContentBundle, ObjectiveStatus, Scalar } from "../content/types.js";

export interface InventoryEntry { itemId: string; quantity: number; }
export interface ActiveConversation { conversationId: string; nodeId: string; }
export interface GameRuntimeState {
  sceneId: string;
  player: { x: number; y: number; facing: "up" | "down" | "left" | "right" };
  gameTime: number;
  flags: Record<string, Scalar>;
  inventory: Record<string, number>;
  discoveries: string[];
  objectiveStatuses: Record<string, ObjectiveStatus>;
  relationships: Record<string, Record<string, number>>;
  sceneEntities: Record<string, Record<string, Scalar>>;
  dialogueHistory: string[];
  activeConversation: ActiveConversation | null;
  completedEvents: string[];
  notifications: Array<{ message: string; tone: "info" | "success" | "warning" }>;
  revision: number;
}

export function createInitialState(content: ContentBundle): GameRuntimeState {
  const scene = content.scenes.find((candidate) => candidate.id === content.game.startSceneId);
  const spawn = scene?.spawns.find((candidate) => candidate.id === content.game.startSpawnId) ?? scene?.spawns[0];
  const objectiveStatuses: Record<string, ObjectiveStatus> = {};
  for (const objective of content.objectives) objectiveStatuses[objective.id] = objective.initialStatus ?? "locked";
  const relationships: GameRuntimeState["relationships"] = {};
  for (const relation of content.relationships) {
    relationships[relation.characterId] = Object.fromEntries(Object.entries(relation.stats).map(([name, range]) => [name, range.initial]));
  }
  return {
    sceneId: content.game.startSceneId,
    player: { x: spawn?.x ?? 0, y: spawn?.y ?? 0, facing: spawn?.facing ?? "down" },
    gameTime: 0,
    flags: Object.fromEntries(content.stories.flatMap((story) => Object.entries(story.initialFlags ?? {}))),
    inventory: {}, discoveries: [], objectiveStatuses, relationships, sceneEntities: {}, dialogueHistory: [],
    activeConversation: null, completedEvents: [], notifications: [], revision: 0,
  };
}

export function withPlayerPosition(state: GameRuntimeState, x: number, y: number, facing = state.player.facing): GameRuntimeState {
  return { ...state, player: { x, y, facing }, revision: state.revision + 1 };
}
