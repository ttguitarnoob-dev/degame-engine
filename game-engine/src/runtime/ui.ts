import type { ComponentType } from "react";
import type { ContentBundle } from "../content/types.js";
import type { GameEngine } from "./engine.js";
import type { GameRuntimeState } from "./state.js";

export interface GameUIProps {
    content: ContentBundle;
    state: GameRuntimeState;
    engine: GameEngine;
}

export interface DialogueUIProps extends GameUIProps {
    dialogue: NonNullable<ReturnType<GameEngine["getActiveDialogue"]>>;
}

export interface GameUISlots {
    hud?: ComponentType<GameUIProps>;
    header?: ComponentType<GameUIProps>;
    statusBar?: ComponentType<GameUIProps>;
    dialogue?: ComponentType<DialogueUIProps>;
    inventory?: ComponentType<GameUIProps>;
    overlay?: ComponentType<GameUIProps>;
}
