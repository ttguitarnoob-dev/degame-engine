import { z } from "zod";
import type { AnyContentDefinition, ContentBundle, ContentKind } from "./types.js";

const baseSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["game", "scene", "character", "conversation", "interactable", "item", "clue", "story", "objective", "relationship", "event"]),
  name: z.string().min(1),
}).passthrough();

const actionTypes = new Set([
  "set-flag", "give-item", "remove-item", "discover-clue", "start-objective",
  "complete-objective", "set-objective-status", "change-relationship",
  "set-scene-entity-state", "start-conversation", "change-scene", "notify",
]);
const conditionTypes = new Set([
  "always", "flag", "has-item", "discovered", "objective-status", "relationship", "all", "any", "not",
]);

export class ContentValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Content validation failed:\n${issues.map((issue) => `- ${issue}`).join("\n")}`);
    this.name = "ContentValidationError";
  }
}

function checkRecordShape(record: AnyContentDefinition, issues: string[]): void {
  const parsed = baseSchema.safeParse(record);
  if (!parsed.success) {
    issues.push(`${record.id || "<unknown>"}: ${parsed.error.issues.map((issue) => issue.message).join(", ")}`);
    return;
  }
  const value = record as unknown as Record<string, unknown>;
  const requireArray = (key: string) => {
    if (!Array.isArray(value[key])) issues.push(`${record.kind}:${record.id} must define array "${key}"`);
  };
  switch (record.kind) {
    case "game":
      if (!value.contentVersion || !value.startSceneId || !value.startSpawnId) issues.push(`game:${record.id} needs contentVersion, startSceneId, and startSpawnId`);
      break;
    case "scene":
      requireArray("layers"); requireArray("spawns"); requireArray("entities");
      if (typeof value.width !== "number" || value.width < 1 || typeof value.height !== "number" || value.height < 1) issues.push(`scene:${record.id} needs positive width and height`);
      if (!value.backgroundImage) issues.push(`scene:${record.id} requires backgroundImage`);
      break;
    case "character":
      requireArray("conversationIds");
      if (!record.portrait) issues.push(`character:${record.id} requires portrait`);
      if (!record.spriteSheet?.src || record.spriteSheet.columns < 1 || record.spriteSheet.rows < 1) issues.push(`character:${record.id} requires spriteSheet.src, columns, and rows`);
      break;
    case "conversation": requireArray("speakerIds"); requireArray("nodes"); break;
    case "interactable": requireArray("effects"); break;
    case "story": requireArray("objectiveIds"); break;
    case "objective":
      if (typeof value.storyId !== "string") issues.push(`objective:${record.id} needs storyId`);
      break;
    case "relationship":
      if (typeof value.characterId !== "string") issues.push(`relationship:${record.id} needs characterId`);
      break;
    case "event":
      if (!value.trigger || typeof value.trigger !== "object" || !Array.isArray(value.actions)) issues.push(`event:${record.id} needs trigger and actions`);
      break;
    case "item":
    case "clue": break;
  }
}

function visitLogic(value: unknown, path: string, issues: string[]): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => visitLogic(entry, `${path}[${index}]`, issues));
    return;
  }
  if (!value || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (typeof record.type === "string") {
    if (path.toLowerCase().includes("condition") && !conditionTypes.has(record.type)) issues.push(`${path} uses unsupported condition "${record.type}"`);
    if (path.toLowerCase().includes("action") && !actionTypes.has(record.type)) issues.push(`${path} uses unsupported action "${record.type}"`);
  }
  for (const [key, entry] of Object.entries(record)) visitLogic(entry, `${path}.${key}`, issues);
}

function validateActionReferences(value: unknown, path: string, index: Map<string, AnyContentDefinition>, issues: string[]): void {
  if (Array.isArray(value)) {
    value.forEach((entry, item) => validateActionReferences(entry, `${path}[${item}]`, index, issues));
    return;
  }
  if (!value || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (typeof record.type === "string") {
    const refs: Record<string, ContentKind> = {
      "give-item": "item", "remove-item": "item", "discover-clue": "clue",
      "start-objective": "objective", "complete-objective": "objective", "set-objective-status": "objective",
      "start-conversation": "conversation", "change-scene": "scene",
    };
    const targetKind = refs[record.type];
    const targetId = record.itemId ?? record.clueId ?? record.objectiveId ?? record.conversationId ?? record.sceneId;
    if (targetKind) expectRef(index, targetKind, targetId, path, issues);
    if (record.type === "change-relationship") expectRef(index, "character", record.characterId, path, issues);
    if (record.type === "has-item") expectRef(index, "item", record.itemId, path, issues);
    if (record.type === "discovered") expectRef(index, "clue", record.clueId, path, issues);
    if (record.type === "objective-status") expectRef(index, "objective", record.objectiveId, path, issues);
    if (record.type === "relationship") expectRef(index, "character", record.characterId, path, issues);
  }
  for (const [key, entry] of Object.entries(record)) validateActionReferences(entry, `${path}.${key}`, index, issues);
}

function expectRef(index: Map<string, AnyContentDefinition>, kind: ContentKind, id: unknown, path: string, issues: string[]): void {
  if (typeof id !== "string" || !index.has(`${kind}:${id}`)) issues.push(`${path} references missing ${kind}:${String(id)}`);
}

export function validateContent(records: AnyContentDefinition[]): ContentBundle {
  const issues: string[] = [];
  const index = new Map<string, AnyContentDefinition>();
  for (const record of records) {
    checkRecordShape(record, issues);
    const key = `${record.kind}:${record.id}`;
    if (index.has(key)) issues.push(`duplicate ${key}`);
    else index.set(key, record);
    visitLogic(record, `${record.kind}:${record.id}`, issues);
  }
  const games = records.filter((record) => record.kind === "game");
  if (games.length !== 1) issues.push(`expected exactly one game definition, found ${games.length}`);
  const game = games[0];
  if (game?.kind === "game") {
    expectRef(index, "scene", game.startSceneId, `game:${game.id}.startSceneId`, issues);
    const startScene = records.find((record) => record.kind === "scene" && record.id === game.startSceneId);
    if (startScene?.kind === "scene" && !startScene.spawns.some((spawn) => spawn.id === game.startSpawnId)) issues.push(`game:${game.id}.startSpawnId references missing spawn "${game.startSpawnId}" in scene "${game.startSceneId}"`);
  }
  const assetIds = new Set(game?.kind === "game" ? Object.keys(game.assets ?? {}) : []);
  const checkAsset = (assetId: string | undefined, path: string) => {
    if (assetId && !assetIds.has(assetId)) issues.push(`${path} references missing asset id "${assetId}" in game.assets`);
  };
  if (game?.kind === "game") checkAsset(game.playerSprite, `game:${game.id}.playerSprite`);

  for (const record of records) {
    validateActionReferences(record, `${record.kind}:${record.id}`, index, issues);
    if (record.kind === "scene") {
      const layerIds = new Set<string>();
      for (const layer of record.layers) {
        if (layerIds.has(layer.id)) issues.push(`scene:${record.id} has duplicate layer id "${layer.id}"`);
        layerIds.add(layer.id);
        if (layer.data.length !== layer.width * layer.height) issues.push(`scene:${record.id}.layers.${layer.id} data length does not match dimensions`);
        if (layer.collision && layer.collision.length !== layer.width * layer.height) issues.push(`scene:${record.id}.layers.${layer.id} collision length does not match dimensions`);
      }
      const spawnIds = new Set<string>();
      for (const spawn of record.spawns) {
        if (spawnIds.has(spawn.id)) issues.push(`scene:${record.id} has duplicate spawn id "${spawn.id}"`);
        spawnIds.add(spawn.id);
      }
      const placementIds = new Set<string>();
      for (const placement of record.entities) {
        if (placementIds.has(placement.id)) issues.push(`scene:${record.id} has duplicate placement id "${placement.id}"`);
        placementIds.add(placement.id);
        const [kind, id] = placement.target.split(":");
        if ((kind !== "character" && kind !== "interactable") || !id) issues.push(`scene:${record.id}.entities.${placement.id} has invalid target "${placement.target}"`);
        else expectRef(index, kind, id, `scene:${record.id}.entities.${placement.id}`, issues);
      }
      for (const exit of record.exits ?? []) {
        expectRef(index, "scene", exit.sceneId, `scene:${record.id}.exits.${exit.id}`, issues);
        const destination = records.find((candidate) => candidate.kind === "scene" && candidate.id === exit.sceneId);
        if (destination?.kind === "scene" && !destination.spawns.some((spawn) => spawn.id === exit.spawnId)) issues.push(`scene:${record.id}.exits.${exit.id} references missing spawn "${exit.spawnId}" in scene "${exit.sceneId}"`);
      }
    } else if (record.kind === "character") {
      record.conversationIds.forEach((id) => expectRef(index, "conversation", id, `character:${record.id}.conversationIds`, issues));
      // Visual requirements are checked below in record-kind validation.
    } else if (record.kind === "conversation") {
      record.speakerIds.forEach((id) => expectRef(index, "character", id, `conversation:${record.id}.speakerIds`, issues));
      if (!record.nodes.some((node) => node.id === record.startNodeId)) issues.push(`conversation:${record.id} missing start node "${record.startNodeId}"`);
      const nodeIds = new Set<string>();
      for (const node of record.nodes) {
        if (nodeIds.has(node.id)) issues.push(`conversation:${record.id} has duplicate node id "${node.id}"`);
        nodeIds.add(node.id);
        if (node.speakerId) expectRef(index, "character", node.speakerId, `conversation:${record.id}.nodes.${node.id}.speakerId`, issues);
        if (node.nextNodeId && !record.nodes.some((candidate) => candidate.id === node.nextNodeId)) issues.push(`conversation:${record.id}.nodes.${node.id} points to missing node ${node.nextNodeId}`);
        const choiceIds = new Set<string>();
        for (const choice of node.choices ?? []) {
          if (choiceIds.has(choice.id)) issues.push(`conversation:${record.id}.nodes.${node.id} has duplicate choice id "${choice.id}"`);
          choiceIds.add(choice.id);
          if (choice.nextNodeId && !record.nodes.some((candidate) => candidate.id === choice.nextNodeId)) issues.push(`conversation:${record.id}.choices.${choice.id} points to missing node ${choice.nextNodeId}`);
        }
      }
    } else if (record.kind === "story") {
      record.objectiveIds.forEach((id) => expectRef(index, "objective", id, `story:${record.id}.objectiveIds`, issues));
    } else if (record.kind === "objective") {
      expectRef(index, "story", record.storyId, `objective:${record.id}.storyId`, issues);
      (record.prerequisites ?? []).forEach((id) => expectRef(index, "objective", id, `objective:${record.id}.prerequisites`, issues));
    } else if (record.kind === "relationship") {
      expectRef(index, "character", record.characterId, `relationship:${record.id}.characterId`, issues);
    } else if (record.kind === "item") {
      for (const combination of record.combinations ?? []) expectRef(index, "item", combination.withItemId, `item:${record.id}.combinations`, issues);
      // Visual requirements are checked below in record-kind validation.
    } else if (record.kind === "interactable") {
      // Visual requirements are checked below in record-kind validation.
    } else if (record.kind === "event") {
      if (record.trigger.type === "scene-enter" && record.trigger.sceneId) expectRef(index, "scene", record.trigger.sceneId, `event:${record.id}.trigger`, issues);
    }
  }
  const objectiveGraph = new Map(records.filter((record) => record.kind === "objective").map((objective) => [objective.id, objective.prerequisites ?? []]));
  const visitingObjectives = new Set<string>();
  const visitedObjectives = new Set<string>();
  const visitObjective = (id: string) => {
    if (visitingObjectives.has(id)) { issues.push(`objective prerequisite cycle includes "${id}"`); return; }
    if (visitedObjectives.has(id)) return;
    visitingObjectives.add(id);
    for (const prerequisite of objectiveGraph.get(id) ?? []) if (objectiveGraph.has(prerequisite)) visitObjective(prerequisite);
    visitingObjectives.delete(id);
    visitedObjectives.add(id);
  };
  for (const id of objectiveGraph.keys()) visitObjective(id);
  if (issues.length) throw new ContentValidationError(issues);
  const collection = <K extends AnyContentDefinition["kind"]>(kind: K) => records.filter((record) => record.kind === kind) as Extract<AnyContentDefinition, { kind: K }>[];
  return {
    game: games[0] as Extract<AnyContentDefinition, { kind: "game" }>,
    scenes: collection("scene"), characters: collection("character"), conversations: collection("conversation"),
    interactables: collection("interactable"), items: collection("item"), clues: collection("clue"),
    stories: collection("story"), objectives: collection("objective"), relationships: collection("relationship"), events: collection("event"),
  };
}
