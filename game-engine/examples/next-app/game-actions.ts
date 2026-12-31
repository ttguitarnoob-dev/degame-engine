"use server";

// This is the intended single host integration point for Prisma. Copy this file
// into the host app's server-only actions folder and adjust only the prisma import.
import { prisma } from "@/lib/prisma";
import { content } from "@degame/narrative-engine/content";
import { createSaveSnapshot, GameEngine, parseSaveSnapshot } from "@degame/narrative-engine/runtime";
import { createPrismaSaveStore, SaveService } from "@degame/narrative-engine/server";

const saves = new SaveService(createPrismaSaveStore(prisma));

export async function createGameSave() {
  const engine = new GameEngine(content);
  return saves.create(createSaveSnapshot(content, engine.state));
}

export async function loadGameSave(saveId: string) {
  const record = await saves.load(saveId);
  const state = parseSaveSnapshot(record.state, content);
  return { saveId: record.saveId, revision: record.revision, state };
}

export async function writeGameSave(saveId: string, expectedRevision: number, snapshot: unknown) {
  const state = parseSaveSnapshot(snapshot, content);
  return saves.save(saveId, expectedRevision, createSaveSnapshot(content, state));
}
