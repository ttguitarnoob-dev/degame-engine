import type { ClueDefinition } from "../../types.js";

const clue = {
  id: "lantern-clue",
  kind: "clue",
  name: "Fresh wax",
  description: "A drop of warm blue wax is stuck to the tide marker.",
  journalText: "The lantern was recently carried to the tide marker.",
  discoveryEffects: [{ type: "give-item", itemId: "wax-sample" }],
} satisfies ClueDefinition;

export default clue;
