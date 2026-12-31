import type { StoryDefinition } from "../../types.js";

const story = {
  id: "lantern-mystery",
  kind: "story",
  name: "The Unattended Lantern",
  objectiveIds: ["find-the-tide-marker"],
  initialFlags: { met_mira: false },
} satisfies StoryDefinition;

export default story;
