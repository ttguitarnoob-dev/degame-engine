import type { ItemDefinition } from "../../types.js";

const waxSample = {
  id: "wax-sample",
  kind: "item",
  name: "Blue wax sample",
  description: "A small piece of wax gathered from the tide marker.",
  stackable: true,
  maxStack: 5,
  usable: true,
  useEffects: [{ actions: [{ type: "notify", message: "The wax is still faintly warm." }] }],
} satisfies ItemDefinition;

export default waxSample;
