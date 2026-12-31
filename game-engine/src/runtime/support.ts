import type { SceneDefinition } from "../content/types.js";

export interface GridPoint { x: number; y: number; }

/** Breadth-first tile navigation helper for simple NPC routes; diagonal movement is intentionally excluded. */
export function findTilePath(scene: SceneDefinition, start: GridPoint, goal: GridPoint): GridPoint[] | null {
  const layers = scene.layers.filter((layer) => layer.collision);
  const blocked = (x: number, y: number) => x < 0 || y < 0 || x >= scene.width || y >= scene.height || layers.some((layer) => layer.collision?.[y * layer.width + x]);
  const key = ({ x, y }: GridPoint) => `${x},${y}`;
  const source = { x: Math.floor(start.x), y: Math.floor(start.y) };
  const target = { x: Math.floor(goal.x), y: Math.floor(goal.y) };
  if (blocked(target.x, target.y)) return null;
  const queue = [source];
  const previous = new Map<string, string | null>([[key(source), null]]);
  const points = new Map<string, GridPoint>([[key(source), source]]);
  while (queue.length) {
    const current = queue.shift()!;
    if (current.x === target.x && current.y === target.y) {
      const path: GridPoint[] = [];
      let cursor: string | null = key(target);
      while (cursor) { path.unshift(points.get(cursor)!); cursor = previous.get(cursor) ?? null; }
      return path;
    }
    for (const next of [{ x: current.x + 1, y: current.y }, { x: current.x - 1, y: current.y }, { x: current.x, y: current.y + 1 }, { x: current.x, y: current.y - 1 }]) {
      const nextKey = key(next);
      if (blocked(next.x, next.y) || previous.has(nextKey)) continue;
      previous.set(nextKey, key(current)); points.set(nextKey, next); queue.push(next);
    }
  }
  return null;
}

export function scheduledPosition<T extends { at: number }>(schedule: T[] | undefined, minuteOfDay: number): T | undefined {
  return [...(schedule ?? [])].filter((entry) => entry.at <= minuteOfDay).sort((a, b) => b.at - a.at)[0];
}

export function resolveAsset(assetId: string | undefined, assetMap: Record<string, string> | undefined): string | undefined {
  if (!assetId) return undefined;
  return assetMap?.[assetId] ?? assetId;
}

export type TranslationTable = Record<string, Record<string, string>>;
export function translate(table: TranslationTable, locale: string, key: string, fallback = key): string {
  return table[locale]?.[key] ?? table.en?.[key] ?? fallback;
}

export interface AudioAdapter {
  play(soundId: string, options?: { volume?: number; loop?: boolean }): void;
  stop(soundId?: string): void;
}

export interface AnalyticsAdapter {
  track(event: string, properties?: Record<string, string | number | boolean>): void;
}
