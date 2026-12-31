import type { CharacterDefinition } from "../../types.js";

const mira = {
  id: "mira",
  kind: "character",
  name: "Mira",
  description: "The harbor's night-shift keeper.",
  conversationIds: ["mira-first-meeting"],
  interactionLabel: "Talk to Mira",
  stats: { trust: 0 },
} satisfies CharacterDefinition;

export default mira;
