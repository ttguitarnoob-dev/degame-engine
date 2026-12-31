import type { GameDefinition } from "../../types.js";

const game = {
  id: "lanterns-at-low-tide",
  kind: "game",
  name: "Lanterns at Low Tide",
  description: "A tiny sample used to demonstrate content-driven scenes and conversations.",
  contentVersion: "1.0.0",
  saveSchemaVersion: 1,
  startSceneId: "harbor-square",
  startSpawnId: "arrival",
  tileSize: 16,
  settings: { movementSpeed: 110, interactionDistance: 28, locale: "en" },
} satisfies GameDefinition;

export default game;
