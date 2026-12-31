import { z } from "zod";
import type { ContentBundle } from "../content/types.js";
import type { GameRuntimeState } from "./state.js";

export interface SaveSnapshot {
  schemaVersion: number;
  contentVersion: string;
  gameId: string;
  state: Omit<GameRuntimeState, "notifications">;
}

const runtimeStateSchema = z.object({
  sceneId: z.string(),
  player: z.object({ x: z.number(), y: z.number(), facing: z.enum(["up", "down", "left", "right"]) }),
  gameTime: z.number(),
  flags: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  inventory: z.record(z.string(), z.number().nonnegative()),
  discoveries: z.array(z.string()),
  objectiveStatuses: z.record(z.string(), z.enum(["locked", "available", "active", "completed", "failed"])),
  relationships: z.record(z.string(), z.record(z.string(), z.number())),
  sceneEntities: z.record(z.string(), z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))),
  dialogueHistory: z.array(z.string()),
  activeConversation: z.object({ conversationId: z.string(), nodeId: z.string() }).nullable(),
  completedEvents: z.array(z.string()),
  revision: z.number().int().nonnegative(),
}).passthrough();
const snapshotSchema = z.object({ schemaVersion: z.number().int(), contentVersion: z.string(), gameId: z.string(), state: runtimeStateSchema });

export function createSaveSnapshot(content: ContentBundle, state: GameRuntimeState): SaveSnapshot {
  const { notifications: _notifications, ...persistentState } = state;
  return { schemaVersion: content.game.saveSchemaVersion, contentVersion: content.game.contentVersion, gameId: content.game.id, state: persistentState };
}

export function parseSaveSnapshot(value: unknown, content: ContentBundle): GameRuntimeState {
  const parsed = snapshotSchema.parse(value);
  if (parsed.gameId !== content.game.id) throw new Error(`Save belongs to game "${parsed.gameId}", not "${content.game.id}".`);
  if (parsed.schemaVersion !== content.game.saveSchemaVersion) throw new Error(`Unsupported save schema version ${parsed.schemaVersion}; expected ${content.game.saveSchemaVersion}.`);
  if (parsed.contentVersion !== content.game.contentVersion) throw new Error(`Save content version "${parsed.contentVersion}" is incompatible with "${content.game.contentVersion}"; no migration is registered.`);
  const scene = content.scenes.find((entry) => entry.id === parsed.state.sceneId);
  if (!scene) throw new Error(`Save refers to missing scene "${parsed.state.sceneId}".`);
  for (const id of Object.keys(parsed.state.inventory)) if (!content.items.some((entry) => entry.id === id)) throw new Error(`Save inventory refers to missing item "${id}".`);
  for (const id of parsed.state.discoveries) if (!content.clues.some((entry) => entry.id === id)) throw new Error(`Save refers to missing clue "${id}".`);
  for (const id of Object.keys(parsed.state.objectiveStatuses)) if (!content.objectives.some((entry) => entry.id === id)) throw new Error(`Save refers to missing objective "${id}".`);
  for (const id of parsed.state.dialogueHistory) if (!content.conversations.some((entry) => entry.id === id)) throw new Error(`Save refers to missing conversation "${id}".`);
  if (parsed.state.activeConversation) {
    const active = content.conversations.find((entry) => entry.id === parsed.state.activeConversation?.conversationId);
    if (!active?.nodes.some((node) => node.id === parsed.state.activeConversation?.nodeId)) throw new Error("Save refers to a missing active dialogue node.");
  }
  return { ...parsed.state, notifications: [] } as GameRuntimeState;
}
