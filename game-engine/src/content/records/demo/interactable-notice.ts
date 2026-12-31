import type { InteractableDefinition } from "../../types.js";

const notice = {
  id: "harbor-notice",
  kind: "interactable",
  name: "Harbor notice board",
  prompt: "Read the notice",
  repeatable: true,
  effects: [{ actions: [{ type: "notify", message: "The north gate is closed until the morning tide." }] }],
} satisfies InteractableDefinition;

export default notice;
