import type { ActionDefinition, ContentBundle, EffectDefinition } from "../content/types.js";
import { applyActions, availableChoices, chooseDialogue, conditionsMet, enterDialogueNode, refreshObjectives, runEffect } from "./logic.js";
import { createInitialState, type GameRuntimeState, withPlayerPosition } from "./state.js";

export type EngineListener = (state: GameRuntimeState) => void;
export type InteractionResult = { ok: true; kind: "conversation" | "effect"; message?: string } | { ok: false; reason: string };

/** Game-agnostic state machine. Content is data; behavior is selected through built-in action/condition definitions. */
export class GameEngine {
  readonly content: ContentBundle;
  private current: GameRuntimeState;
  private listeners = new Set<EngineListener>();

  constructor(content: ContentBundle, initialState = createInitialState(content)) {
    this.content = content;
    this.current = refreshObjectives(initialState, content);
  }

  get state(): GameRuntimeState { return this.current; }

  subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener);
    listener(this.current);
    return () => this.listeners.delete(listener);
  }

  private commit(state: GameRuntimeState): GameRuntimeState {
    this.current = state;
    for (const listener of this.listeners) listener(state);
    return state;
  }

  private commitWithFlagEvents(state: GameRuntimeState): GameRuntimeState {
    let next = refreshObjectives(state, this.content);
    const pending = new Set([...Object.keys(next.flags), ...Object.keys(this.current.flags)].filter((key) => next.flags[key] !== this.current.flags[key]));
    const processed = new Set<string>();
    while (pending.size) {
      const key = pending.values().next().value as string;
      pending.delete(key);
      if (processed.has(key)) continue;
      processed.add(key);
      for (const event of this.content.events) {
        if (event.trigger.type !== "flag-changed" || event.trigger.key !== key || (event.once && next.completedEvents.includes(event.id)) || !conditionsMet(event.conditions, next)) continue;
        const previousFlags = next.flags;
        next = applyActions(event.actions, next, this.content);
        if (event.once) next = { ...next, completedEvents: [...next.completedEvents, event.id] };
        for (const changed of new Set([...Object.keys(next.flags), ...Object.keys(previousFlags)])) if (next.flags[changed] !== previousFlags[changed] && !processed.has(changed)) pending.add(changed);
      }
    }
    return this.commit(refreshObjectives(next, this.content));
  }

  setPlayerPosition(x: number, y: number, facing?: GameRuntimeState["player"]["facing"]): void {
    this.commit(withPlayerPosition(this.current, x, y, facing));
  }

  perform(actions: ActionDefinition[]): void {
    this.commitWithFlagEvents(applyActions(actions, this.current, this.content));
  }

  beginConversation(conversationId: string): InteractionResult {
    const conversation = this.content.conversations.find((entry) => entry.id === conversationId);
    if (!conversation) return { ok: false, reason: `Unknown conversation: ${conversationId}` };
    if (!conditionsMet(conversation.conditions, this.current)) return { ok: false, reason: "Conversation conditions are not met." };
    if (conversation.repeatable === false && this.current.dialogueHistory.includes(conversationId)) return { ok: false, reason: "This conversation has already been completed." };
    const next = applyActions(conversation.onStart ?? [], this.current, this.content);
    this.commitWithFlagEvents(enterDialogueNode(conversationId, conversation.startNodeId, next, this.content));
    return { ok: true, kind: "conversation" };
  }

  interact(placementId: string): InteractionResult {
    const scene = this.content.scenes.find((entry) => entry.id === this.current.sceneId);
    const placement = scene?.entities.find((entity) => entity.id === placementId);
    if (!placement) return { ok: false, reason: `No entity placement "${placementId}" in the current scene.` };
    const [kind, definitionId] = placement.target.split(":");
    if (kind === "character") {
      const character = this.content.characters.find((entry) => entry.id === definitionId);
      if (!character) return { ok: false, reason: `Missing character definition "${definitionId}".` };
      for (const conversationId of character.conversationIds) {
        const result = this.beginConversation(conversationId);
        if (result.ok) return result;
      }
      return { ok: false, reason: "No available conversation." };
    }
    if (kind === "interactable") {
      const definition = this.content.interactables.find((entry) => entry.id === definitionId);
      if (!definition) return { ok: false, reason: `Missing interactable definition "${definitionId}".` };
      const applicable = definition.effects.filter((effect) => conditionsMet(effect.conditions, this.current));
      if (!applicable.length) return { ok: false, reason: "Interaction conditions are not met." };
      let next = this.current;
      for (const effect of applicable) next = runEffect(effect, next, this.content);
      this.commitWithFlagEvents(next);
      return { ok: true, kind: "effect" };
    }
    return { ok: false, reason: `Unsupported target type "${kind}".` };
  }

  getActiveDialogue() {
    const active = this.current.activeConversation;
    const conversation = this.content.conversations.find((entry) => entry.id === active?.conversationId);
    const node = conversation?.nodes.find((entry) => entry.id === active?.nodeId);
    return node && conversation ? { conversation, node, choices: availableChoices(this.current, this.content) } : null;
  }

  chooseDialogue(choiceId?: string): void {
    this.commitWithFlagEvents(chooseDialogue(this.current, this.content, choiceId));
  }

  enterScene(sceneId: string, spawnId?: string): boolean {
    const scene = this.content.scenes.find((entry) => entry.id === sceneId);
    const spawn = scene?.spawns.find((entry) => entry.id === spawnId) ?? scene?.spawns[0];
    if (!scene || !spawn) return false;
    this.commitWithFlagEvents({ ...this.current, sceneId, player: { x: spawn.x, y: spawn.y, facing: spawn.facing ?? "down" }, activeConversation: null, revision: this.current.revision + 1 });
    this.runEvents({ type: "scene-enter", sceneId });
    return true;
  }

  advanceTime(minutes = 1): void {
    if (minutes <= 0) return;
    this.commit({ ...this.current, gameTime: this.current.gameTime + minutes, revision: this.current.revision + 1 });
    this.runEvents({ type: "time", at: this.current.gameTime });
  }

  runEvents(trigger: { type: "scene-enter"; sceneId: string } | { type: "time"; at: number } | { type: "flag-changed"; key: string }): void {
    let next = this.current;
    for (const event of this.content.events) {
      const matches = event.trigger.type === trigger.type &&
        (trigger.type === "time" ? event.trigger.type === "time" && event.trigger.at <= trigger.at : trigger.type === "scene-enter" ? event.trigger.type === "scene-enter" && (!event.trigger.sceneId || event.trigger.sceneId === trigger.sceneId) : event.trigger.type === "flag-changed" && event.trigger.key === trigger.key);
      if (!matches || (event.once && next.completedEvents.includes(event.id)) || !conditionsMet(event.conditions, next)) continue;
      next = applyActions(event.actions, next, this.content);
      if (event.once) next = { ...next, completedEvents: [...next.completedEvents, event.id] };
    }
    if (next !== this.current) this.commitWithFlagEvents(next);
  }

  runEffects(effects: EffectDefinition[]): void {
    let next = this.current;
    for (const effect of effects) next = runEffect(effect, next, this.content);
    if (next !== this.current) this.commitWithFlagEvents(next);
  }

  discoverClue(clueId: string): boolean {
    if (!this.content.clues.some((clue) => clue.id === clueId)) return false;
    this.perform([{ type: "discover-clue", clueId }]);
    return true;
  }

  useItem(itemId: string): InteractionResult {
    const item = this.content.items.find((entry) => entry.id === itemId);
    if (!item) return { ok: false, reason: `Unknown item: ${itemId}` };
    if ((this.current.inventory[itemId] ?? 0) < 1) return { ok: false, reason: "That item is not in the inventory." };
    const effects = item.useEffects ?? [];
    const applicable = effects.filter((effect) => conditionsMet(effect.conditions, this.current));
    if (!applicable.length) return { ok: false, reason: "This item cannot be used right now." };
    let next = this.current;
    for (const effect of applicable) next = runEffect(effect, next, this.content);
    this.commitWithFlagEvents(next);
    return { ok: true, kind: "effect" };
  }

  combineItems(itemId: string, withItemId: string): InteractionResult {
    if ((this.current.inventory[itemId] ?? 0) < 1 || (this.current.inventory[withItemId] ?? 0) < 1) return { ok: false, reason: "Both items must be in the inventory." };
    const first = this.content.items.find((item) => item.id === itemId);
    const second = this.content.items.find((item) => item.id === withItemId);
    const combination = first?.combinations?.find((entry) => entry.withItemId === withItemId)
      ?? second?.combinations?.find((entry) => entry.withItemId === itemId);
    if (!combination) return { ok: false, reason: "These items cannot be combined." };
    let next = this.current;
    for (const consumeId of combination.consume ?? [itemId, withItemId]) next = applyActions([{ type: "remove-item", itemId: consumeId }], next, this.content);
    for (const effect of combination.effects) next = runEffect(effect, next, this.content);
    this.commitWithFlagEvents(next);
    return { ok: true, kind: "effect" };
  }

  scheduledLocation(characterId: string, minuteOfDay = this.current.gameTime % 1440) {
    const character = this.content.characters.find((entry) => entry.id === characterId);
    return character?.schedule?.filter((entry) => entry.at <= minuteOfDay).sort((a, b) => b.at - a.at)[0];
  }
}
