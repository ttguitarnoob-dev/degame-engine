import { describe, expect, it } from "vitest";
import { content } from "../src/content/generated.js";
import { GameEngine } from "../src/runtime/engine.js";
import { createSaveSnapshot } from "../src/runtime/save.js";
import { createPrismaSaveStore, SaveService } from "../src/server/index.js";

function memoryPrisma() {
  const rows = new Map<string, Record<string, unknown>>();
  return {
    gameSave: {
      async create({ data }: { data: Record<string, unknown> }) {
        const row: Record<string, unknown> = { ...data, updatedAt: new Date() };
        rows.set(String(row.saveId), row);
        return row;
      },
      async findUnique({ where }: { where: { saveId: string } }) {
        return rows.get(where.saveId) ?? null;
      },
      async updateMany({ where, data }: { where: { saveId: string; revision: number }; data: Record<string, unknown> }) {
        const row = rows.get(where.saveId);
        if (!row || row.revision !== where.revision) return { count: 0 };
        const revision = row.revision as number;
        const update = data.revision as { increment: number };
        rows.set(where.saveId, { ...row, ...data, revision: revision + update.increment, updatedAt: new Date() });
        return { count: 1 };
      },
    },
  };
}

describe("Prisma save-store contract", () => {
  it("creates saves and rejects stale revisions atomically", async () => {
    const service = new SaveService(createPrismaSaveStore(memoryPrisma()));
    const snapshot = createSaveSnapshot(content, new GameEngine(content).state);
    const created = await service.create(snapshot);
    expect(created.saveId).toHaveLength(43);
    const updated = await service.save(created.saveId, created.revision, snapshot);
    expect(updated.revision).toBe(1);
    await expect(service.save(created.saveId, created.revision, snapshot)).rejects.toThrow("changed since it was loaded");
  });
});
