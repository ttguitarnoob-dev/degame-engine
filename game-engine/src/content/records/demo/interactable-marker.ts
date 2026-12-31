import type { InteractableDefinition } from "../../types.js";

const marker = {
  id: "tide-marker",
  kind: "interactable",
  name: "Tide marker",
  prompt: "Examine the marker",
  repeatable: true,
  effects: [{ actions: [{ type: "discover-clue", clueId: "lantern-clue" }, { type: "notify", message: "You found warm blue wax on the marker.", tone: "success" }] }],
} satisfies InteractableDefinition;

export default marker;
