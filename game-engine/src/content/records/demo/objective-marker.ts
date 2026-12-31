import type { ObjectiveDefinition } from "../../types.js";

const objective = {
  id: "find-the-tide-marker",
  kind: "objective",
  name: "Find the tide marker",
  description: "Look for the place Mira mentioned beyond the north gate.",
  storyId: "lantern-mystery",
  initialStatus: "available",
  activationConditions: [{ type: "always" }],
  completionConditions: [{ type: "discovered", clueId: "lantern-clue" }],
} satisfies ObjectiveDefinition;

export default objective;
