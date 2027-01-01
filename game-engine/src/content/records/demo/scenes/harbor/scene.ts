import type { SceneDefinition } from "../../../../types.js";

const harbor = {
    id: "harbor-square",
    kind: "scene",
    name: "Harbor Square",
    tileSize: 16,
    width: 20,
    height: 14,
    backgroundImage: "./background.svg",
    layers: [{ id: "ground", width: 20, height: 14, data: Array(280).fill(0) }],
    spawns: [{ id: "arrival", x: 120, y: 112, facing: "down" }],
    entities: [
        { id: "mira-at-pier", target: "character:mira", x: 184, y: 120 },
        { id: "notice-board", target: "interactable:harbor-notice", x: 248, y: 120 },
    ],
    exits: [{ id: "north-gate", x: 304, y: 80, width: 16, height: 64, sceneId: "old-pier", spawnId: "from-gate" }],
} satisfies SceneDefinition;

export default harbor;
