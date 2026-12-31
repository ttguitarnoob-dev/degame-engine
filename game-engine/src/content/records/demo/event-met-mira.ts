import type { EventDefinition } from "../../types.js";

const event = {
  id: "mira-introduction-event",
  kind: "event",
  name: "Mira introduction",
  trigger: { type: "flag-changed", key: "met_mira" },
  conditions: [{ type: "flag", key: "met_mira", equals: true }],
  actions: [{ type: "set-flag", key: "mira_intro_complete", value: true }],
  once: true,
} satisfies EventDefinition;

export default event;
