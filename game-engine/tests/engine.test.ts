import { describe, expect, it } from "vitest";
import { content } from "../src/content/generated.js";
import { ContentValidationError, validateContent } from "../src/content/validate.js";
import { GameEngine } from "../src/runtime/engine.js";
import { createSaveSnapshot, parseSaveSnapshot } from "../src/runtime/save.js";
import type { AnyContentDefinition } from "../src/content/types.js";

const records: AnyContentDefinition[] = [
  content.game, ...content.scenes, ...content.characters, ...content.conversations,
  ...content.interactables, ...content.items, ...content.clues, ...content.stories,
  ...content.objectives, ...content.relationships, ...content.events,
];

describe("content-driven runtime", () => {
  it("loads a scene and starts a character's available conversation", () => {
    const engine = new GameEngine(content);
    expect(engine.state.sceneId).toBe("harbor-square");
    expect(engine.interact("mira-at-pier").ok).toBe(true);
    expect(engine.getActiveDialogue()?.node.id).toBe("opening");
    expect(engine.state.flags.mira_intro_complete).toBe(true);
    engine.chooseDialogue("ask-where");
    expect(engine.getActiveDialogue()?.node.id).toBe("location");
  });

  it("transitions scenes and records clue, item, and objective progression", () => {
    const engine = new GameEngine(content);
    expect(engine.enterScene("old-pier", "from-gate")).toBe(true);
    expect(engine.interact("marker-evidence").ok).toBe(true);
    expect(engine.state.discoveries).toContain("lantern-clue");
    expect(engine.state.inventory["wax-sample"]).toBe(1);
    expect(engine.state.objectiveStatuses["find-the-tide-marker"]).toBe("completed");
  });

  it("runs the configured effect on an interactable", () => {
    const engine = new GameEngine(content);
    const result = engine.interact("notice-board");
    expect(result).toEqual({ ok: true, kind: "effect" });
    expect(engine.state.notifications.at(-1)?.message).toContain("north gate");
  });

  it("rejects content with unresolved scene references", () => {
    const scene = content.scenes[0]!;
    const invalid = { ...scene, entities: [{ id: "missing", target: "character:nope" as const, x: 0, y: 0 }] };
    expect(() => validateContent([content.game, invalid, ...records.filter((record) => record.kind !== "scene")])).toThrow(ContentValidationError);
  });

  it("round-trips the versioned runtime state through a save snapshot", () => {
    const engine = new GameEngine(content);
    engine.discoverClue("lantern-clue");
    const snapshot = createSaveSnapshot(content, engine.state);
    const restored = parseSaveSnapshot(snapshot, content);
    expect(restored.discoveries).toEqual(["lantern-clue"]);
    expect(restored.objectiveStatuses["find-the-tide-marker"]).toBe("completed");
    expect(restored.notifications).toEqual([]);
  });
});
