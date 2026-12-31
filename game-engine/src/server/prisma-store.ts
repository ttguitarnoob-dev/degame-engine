import { randomBytes } from "node:crypto";
import type { SaveSnapshot } from "../runtime/save.js";
import { SaveConflictError, SaveNotFoundError, type SaveStore, type StoredSave } from "./store.js";

interface PrismaGameSaveRecord {
  saveId: string;
  gameId: string;
  contentVersion: string;
  schemaVersion: number;
  revision: number;
  state: unknown;
  updatedAt: Date;
}

/** Structural type lets the host pass its generated Prisma client without coupling this package to that app's generated types. */
export interface PrismaSaveClient {
  gameSave: unknown;
}

interface PrismaGameSaveDelegate {
    create(args: { data: Record<string, unknown> }): Promise<PrismaGameSaveRecord>;
    findUnique(args: { where: { saveId: string } }): Promise<PrismaGameSaveRecord | null>;
    updateMany(args: { where: { saveId: string; revision: number }; data: Record<string, unknown> }): Promise<{ count: number }>;
}

function mapRecord(record: PrismaGameSaveRecord): StoredSave {
  return {
    saveId: record.saveId,
    gameId: record.gameId,
    contentVersion: record.contentVersion,
    schemaVersion: record.schemaVersion,
    revision: record.revision,
    state: record.state as SaveSnapshot,
    updatedAt: record.updatedAt,
  };
}

export class PrismaSaveStore implements SaveStore {
  private readonly delegate: PrismaGameSaveDelegate;
  constructor(prisma: PrismaSaveClient) { this.delegate = prisma.gameSave as PrismaGameSaveDelegate; }

  async create(input: Omit<StoredSave, "updatedAt">): Promise<StoredSave> {
    const record = await this.delegate.create({
      data: {
        saveId: input.saveId,
        gameId: input.gameId,
        contentVersion: input.contentVersion,
        schemaVersion: input.schemaVersion,
        revision: input.revision,
        state: input.state,
      },
    });
    return mapRecord(record);
  }

  async load(saveId: string): Promise<StoredSave | null> {
    const record = await this.delegate.findUnique({ where: { saveId } });
    return record ? mapRecord(record) : null;
  }

  async compareAndSwap(input: { saveId: string; expectedRevision: number; snapshot: SaveSnapshot }): Promise<StoredSave | null> {
    const result = await this.delegate.updateMany({
      where: { saveId: input.saveId, revision: input.expectedRevision },
      data: {
        state: input.snapshot,
        contentVersion: input.snapshot.contentVersion,
        schemaVersion: input.snapshot.schemaVersion,
        revision: { increment: 1 },
        updatedAt: new Date(),
      },
    });
    if (result.count !== 1) return null;
    const updated = await this.load(input.saveId);
    return updated;
  }
}

export function createPrismaSaveStore(prisma: PrismaSaveClient): PrismaSaveStore {
  return new PrismaSaveStore(prisma);
}

export class SaveService {
  constructor(private readonly store: SaveStore) {}

  async create(snapshot: SaveSnapshot): Promise<{ saveId: string; revision: number }> {
    const saveId = randomBytes(32).toString("base64url");
    const saved = await this.store.create({
      saveId,
      gameId: snapshot.gameId,
      contentVersion: snapshot.contentVersion,
      schemaVersion: snapshot.schemaVersion,
      revision: 0,
      state: snapshot,
    });
    return { saveId: saved.saveId, revision: saved.revision };
  }

  async load(saveId: string): Promise<StoredSave> {
    const saved = await this.store.load(saveId);
    if (!saved) throw new SaveNotFoundError();
    return saved;
  }

  async save(saveId: string, expectedRevision: number, snapshot: SaveSnapshot): Promise<{ revision: number }> {
    const saved = await this.store.compareAndSwap({ saveId, expectedRevision, snapshot });
    if (!saved) {
      if (!(await this.store.load(saveId))) throw new SaveNotFoundError();
      throw new SaveConflictError();
    }
    return { revision: saved.revision };
  }
}
