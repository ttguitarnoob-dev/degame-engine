import type { CharacterDefinition } from "../../../../types.js";

const mira = {
    id: "mira",
    kind: "character",
    name: "Mira",
    description: "The harbor's night-shift keeper.",
    portrait: "./portrait.svg",
    spriteSheet: {
        src: "./sprite-sheet.svg",
        columns: 4,
        rows: 4,
        defaultAnimation: "idle-down",
        animations: {
            "idle-down": { from: 0, to: 0 },
            "walk-down": { from: 0, to: 3, speed: 8, loop: true },
            "walk-left": { from: 4, to: 7, speed: 8, loop: true },
            "walk-right": { from: 8, to: 11, speed: 8, loop: true },
            "walk-up": { from: 12, to: 15, speed: 8, loop: true },
        },
    },
    conversationIds: ["mira-first-meeting"],
    interactionLabel: "Talk to Mira",
    stats: { trust: 0 },
} satisfies CharacterDefinition;

export default mira;
