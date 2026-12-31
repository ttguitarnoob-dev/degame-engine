import type { ConversationDefinition } from "../../types.js";

const conversation = {
  id: "mira-first-meeting",
  kind: "conversation",
  name: "A light on the pier",
  speakerIds: ["mira"],
  startNodeId: "opening",
  repeatable: true,
  onStart: [{ type: "set-flag", key: "met_mira", value: true }],
  nodes: [
    {
      id: "opening",
      speakerId: "mira",
      text: "You saw the lantern too? It was lit after the keeper went home.",
      choices: [
        { id: "ask-where", text: "Where did you see it?", nextNodeId: "location" },
        { id: "thank-you", text: "I'll keep an eye out.", actions: [{ type: "change-relationship", characterId: "mira", stat: "trust", amount: 1 }], nextNodeId: "farewell" },
      ],
    },
    { id: "location", speakerId: "mira", text: "At the old tide marker, just beyond the north gate.", nextNodeId: "farewell" },
    { id: "farewell", speakerId: "mira", text: "Be careful around the water tonight." },
  ],
} satisfies ConversationDefinition;

export default conversation;
