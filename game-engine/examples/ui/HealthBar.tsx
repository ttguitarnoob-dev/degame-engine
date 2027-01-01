import type { GameUIProps } from "../../src/runtime/ui.js";

export function HealthBar({ state }: GameUIProps) {
    const value = typeof state.flags.health === "number" ? state.flags.health : 100;
    const max = typeof state.flags.maxHealth === "number" ? state.flags.maxHealth : 100;
    return <section aria-label="Player health"><label htmlFor="player-health">Health {value} / {max}</label><progress id="player-health" value={value} max={max} /></section>;
}
