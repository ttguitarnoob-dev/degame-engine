import type { ActionDefinition, ConditionDefinition, ContentBundle, EffectDefinition, ObjectiveStatus } from "../content/types.js";
import type { GameRuntimeState } from "./state.js";

export function testCondition(condition: ConditionDefinition, state: GameRuntimeState): boolean {
  switch (condition.type) {
    case "always": return true;
    case "flag": return condition.equals === undefined ? Boolean(state.flags[condition.key]) : state.flags[condition.key] === condition.equals;
    case "has-item": return (state.inventory[condition.itemId] ?? 0) >= (condition.quantity ?? 1);
    case "discovered": return state.discoveries.includes(condition.clueId);
    case "objective-status": return state.objectiveStatuses[condition.objectiveId] === condition.status;
    case "relationship": {
      const value = state.relationships[condition.characterId]?.[condition.stat] ?? 0;
      switch (condition.operator) {
        case ">": return value > condition.value;
        case ">=": return value >= condition.value;
        case "=": return value === condition.value;
        case "<=": return value <= condition.value;
        case "<": return value < condition.value;
      }
    }
    case "all": return condition.conditions.every((entry) => testCondition(entry, state));
    case "any": return condition.conditions.some((entry) => testCondition(entry, state));
    case "not": return !testCondition(condition.condition, state);
  }
}

export function conditionsMet(conditions: ConditionDefinition[] | undefined, state: GameRuntimeState): boolean {
  return (conditions ?? []).every((condition) => testCondition(condition, state));
}

function runOne(action: ActionDefinition, state: GameRuntimeState, content: ContentBundle): GameRuntimeState {
  switch (action.type) {
    case "set-flag": return { ...state, flags: { ...state.flags, [action.key]: action.value } };
    case "give-item": return { ...state, inventory: { ...state.inventory, [action.itemId]: (state.inventory[action.itemId] ?? 0) + (action.quantity ?? 1) } };
    case "remove-item": {
      const quantity = Math.max(0, (state.inventory[action.itemId] ?? 0) - (action.quantity ?? 1));
      const inventory = { ...state.inventory };
      if (quantity === 0) delete inventory[action.itemId]; else inventory[action.itemId] = quantity;
      return { ...state, inventory };
    }
    case "discover-clue": {
      if (state.discoveries.includes(action.clueId)) return state;
      const clue = content.clues.find((entry) => entry.id === action.clueId);
      let next = { ...state, discoveries: [...state.discoveries, action.clueId] };
      for (const effect of clue?.discoveryEffects ?? []) next = runOne(effect, next, content);
      return next;
    }
    case "start-objective":
      return { ...state, objectiveStatuses: { ...state.objectiveStatuses, [action.objectiveId]: "active" } };
    case "complete-objective":
      return { ...state, objectiveStatuses: { ...state.objectiveStatuses, [action.objectiveId]: "completed" } };
    case "set-objective-status":
      return { ...state, objectiveStatuses: { ...state.objectiveStatuses, [action.objectiveId]: action.status } };
    case "change-relationship": {
      const definition = content.relationships.find((entry) => entry.characterId === action.characterId);
      const bounds = definition?.stats[action.stat];
      const current = state.relationships[action.characterId]?.[action.stat] ?? bounds?.initial ?? 0;
      const value = Math.max(bounds?.min ?? Number.MIN_SAFE_INTEGER, Math.min(bounds?.max ?? Number.MAX_SAFE_INTEGER, current + action.amount));
      return { ...state, relationships: { ...state.relationships, [action.characterId]: { ...state.relationships[action.characterId], [action.stat]: value } } };
    }
    case "set-scene-entity-state":
      return { ...state, sceneEntities: { ...state.sceneEntities, [action.entityId]: { ...state.sceneEntities[action.entityId], ...action.state } } };
    case "start-conversation": {
      const conversation = content.conversations.find((entry) => entry.id === action.conversationId);
      return conversation ? { ...state, activeConversation: { conversationId: conversation.id, nodeId: conversation.startNodeId } } : state;
    }
    case "change-scene": {
      const scene = content.scenes.find((entry) => entry.id === action.sceneId);
      const spawn = scene?.spawns.find((entry) => entry.id === action.spawnId) ?? scene?.spawns[0];
      return scene && spawn ? { ...state, sceneId: scene.id, player: { x: spawn.x, y: spawn.y, facing: spawn.facing ?? "down" }, activeConversation: null } : state;
    }
    case "notify": return { ...state, notifications: [...state.notifications, { message: action.message, tone: action.tone ?? "info" }] };
  }
}

export function applyActions(actions: ActionDefinition[], state: GameRuntimeState, content: ContentBundle): GameRuntimeState {
  let next = state;
  for (const action of actions) next = runOne(action, next, content);
  for (const relationship of content.relationships) {
    for (const milestone of relationship.milestones ?? []) {
      const eventId = `relationship:${relationship.characterId}:${milestone.stat}:${milestone.atLeast}`;
      const value = next.relationships[relationship.characterId]?.[milestone.stat] ?? 0;
      if (value >= milestone.atLeast && !next.completedEvents.includes(eventId)) {
        for (const action of milestone.actions) next = runOne(action, next, content);
        next = { ...next, completedEvents: [...next.completedEvents, eventId] };
      }
    }
  }
  return next.revision === state.revision ? { ...next, revision: state.revision + 1 } : { ...next, revision: next.revision + 1 };
}

export function runEffect(effect: EffectDefinition, state: GameRuntimeState, content: ContentBundle): GameRuntimeState {
  return conditionsMet(effect.conditions, state) ? applyActions(effect.actions, state, content) : state;
}

export function refreshObjectives(state: GameRuntimeState, content: ContentBundle): GameRuntimeState {
  let statuses = { ...state.objectiveStatuses };
  for (const objective of content.objectives) {
    const current = statuses[objective.id] ?? "locked";
    const prerequisitesMet = (objective.prerequisites ?? []).every((id) => statuses[id] === "completed");
    if (current === "locked" && prerequisitesMet && conditionsMet(objective.activationConditions, { ...state, objectiveStatuses: statuses })) statuses[objective.id] = "available";
    if ((statuses[objective.id] === "active" || statuses[objective.id] === "available") && conditionsMet(objective.completionConditions, { ...state, objectiveStatuses: statuses })) statuses[objective.id] = "completed";
  }
  return { ...state, objectiveStatuses: statuses };
}

export function chooseDialogue(state: GameRuntimeState, content: ContentBundle, choiceId?: string): GameRuntimeState {
  const active = state.activeConversation;
  if (!active) return state;
  const conversation = content.conversations.find((entry) => entry.id === active.conversationId);
  const node = conversation?.nodes.find((entry) => entry.id === active.nodeId);
  if (!conversation || !node) return { ...state, activeConversation: null };
  if (choiceId) {
    const choice = node.choices?.find((entry) => entry.id === choiceId && conditionsMet(entry.conditions, state));
    if (!choice) return state;
    let next = applyActions(choice.actions ?? [], state, content);
    if (choice.nextNodeId) next = enterDialogueNode(conversation.id, choice.nextNodeId, next, content);
    else next = { ...next, activeConversation: null, dialogueHistory: [...next.dialogueHistory, conversation.id] };
    return refreshObjectives(next, content);
  }
  if (node.choices?.length) return state;
  if (node.nextNodeId) return enterDialogueNode(conversation.id, node.nextNodeId, state, content);
  let next = applyActions(conversation.onEnd ?? [], state, content);
  next = { ...next, activeConversation: null, dialogueHistory: [...next.dialogueHistory, conversation.id] };
  return refreshObjectives(next, content);
}

export function availableChoices(state: GameRuntimeState, content: ContentBundle) {
  const active = state.activeConversation;
  const conversation = content.conversations.find((entry) => entry.id === active?.conversationId);
  const node = conversation?.nodes.find((entry) => entry.id === active?.nodeId);
  return (node?.choices ?? []).filter((choice) => conditionsMet(choice.conditions, state));
}

export function enterDialogueNode(conversationId: string, nodeId: string, state: GameRuntimeState, content: ContentBundle): GameRuntimeState {
  const conversation = content.conversations.find((entry) => entry.id === conversationId);
  const node = conversation?.nodes.find((entry) => entry.id === nodeId);
  if (!conversation || !node) return state;
  const next = applyActions(node.actions ?? [], state, content);
  return { ...next, activeConversation: { conversationId, nodeId } };
}

export function objectiveStatus(value: string): ObjectiveStatus | undefined {
  return ["locked", "available", "active", "completed", "failed"].includes(value) ? value as ObjectiveStatus : undefined;
}
