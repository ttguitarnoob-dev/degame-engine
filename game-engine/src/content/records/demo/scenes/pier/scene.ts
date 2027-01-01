import type { SceneDefinition } from "../../../../types.js";

const pier = {
    id: "old-pier",
    kind: "scene",
    name: "Old Tide Marker",
    tileSize: 16,
    width: 16,
    height: 12,
    backgroundImage: "./background.svg",
    layers: [{ id: "boards", width: 16, height: 12, data: Array(192).fill(0) }],
    spawns: [{ id: "from-gate", x: 32, y: 96, facing: "left" }],
    entities: [{ id: "marker-evidence", target: "interactable:tide-marker", x: 128, y: 112 }],
    exits: [{ id: "back-to-square", x: 0, y: 80, width: 16, height: 64, sceneId: "harbor-square", spawnId: "arrival" }],
} satisfies SceneDefinition;

export default pier;
