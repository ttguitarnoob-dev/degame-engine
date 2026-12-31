import type { RelationshipDefinition } from "../../types.js";

const relationship = {
  id: "mira-relationship",
  kind: "relationship",
  name: "Mira's trust",
  characterId: "mira",
  stats: { trust: { min: 0, max: 5, initial: 0 } },
  milestones: [{ stat: "trust", atLeast: 3, actions: [{ type: "notify", message: "Mira trusts you with more of the story." }] }],
} satisfies RelationshipDefinition;

export default relationship;
