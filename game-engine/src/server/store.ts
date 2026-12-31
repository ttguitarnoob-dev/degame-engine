import type { SaveSnapshot } from "../runtime/save.js";

export interface StoredSave {
  saveId: string;
  gameId: string;
  contentVersion: string;
  schemaVersion: number;
  revision: number;
  state: SaveSnapshot;
  updatedAt: Date;
}

export interface SaveStore {
  create(input: Omit<StoredSave, "updatedAt">): Promise<StoredSave>;
  load(saveId: string): Promise<StoredSave | null>;
  compareAndSwap(input: { saveId: string; expectedRevision: number; snapshot: SaveSnapshot }): Promise<StoredSave | null>;
}

export class SaveConflictError extends Error {
  constructor() { super("Save has changed since it was loaded. Reload before saving again."); this.name = "SaveConflictError"; }
}

export class SaveNotFoundError extends Error {
  constructor() { super("Save was not found."); this.name = "SaveNotFoundError"; }
}
