import type { GameUIProps } from "../../src/runtime/ui.js";

export function InventoryWindow({ content, state, engine }: GameUIProps) {
    const entries = Object.entries(state.inventory);
    return <section aria-labelledby="inventory-title"><h2 id="inventory-title">Field bag</h2>{entries.length === 0 ? <p>Nothing collected yet.</p> : entries.map(([itemId, quantity]) => {
        const item = content.items.find((candidate) => candidate.id === itemId);
        if (!item) return null;
        return <article key={itemId}><h3>{item.name} × {quantity}</h3>{item.description && <p>{item.description}</p>} {item.document && <details><summary>Read {item.document.title}</summary><p>{item.document.body}</p></details>}{item.usable && <button type="button" onClick={() => engine.useItem(itemId)}>Use</button>}</article>;
    })}</section>;
}
