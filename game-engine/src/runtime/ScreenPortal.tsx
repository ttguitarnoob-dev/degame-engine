"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import kaplay from "kaplay";
import type { ContentBundle } from "../content/types.js";
import { content as bundledContent } from "../content/generated.js";
import { GameEngine } from "./engine.js";
import type { GameRuntimeState } from "./state.js";
import { createSaveSnapshot } from "./save.js";
import { imageAssetSource } from "./assets.js";
import type { GameUIProps, GameUISlots } from "./ui.js";

export interface ScreenPortalProps {
  content?: ContentBundle;
  engine?: GameEngine;
  className?: string;
  style?: CSSProperties;
  onStateChange?: (state: GameRuntimeState) => void;
  onCheckpoint?: (snapshot: ReturnType<typeof createSaveSnapshot>) => void;
  ui?: GameUISlots;
}

/** React host for the canvas runtime and the accessible HTML narrative interface. */
export function ScreenPortal({ content = bundledContent, engine: suppliedEngine, className, style, onStateChange, onCheckpoint, ui }: ScreenPortalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useMemo(() => suppliedEngine ?? new GameEngine(content), [content, suppliedEngine]);
  const [state, setState] = useState(engine.state);
  const [notice, setNotice] = useState("");
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const playerPosition = useRef({ x: engine.state.player.x, y: engine.state.player.y });

  useEffect(() => {
    let previous: GameRuntimeState | undefined;
    return engine.subscribe((next) => {
      if (previous && onCheckpoint && (
        previous.sceneId !== next.sceneId || previous.gameTime !== next.gameTime ||
        previous.flags !== next.flags || previous.inventory !== next.inventory ||
        previous.discoveries !== next.discoveries || previous.objectiveStatuses !== next.objectiveStatuses ||
        previous.relationships !== next.relationships || previous.sceneEntities !== next.sceneEntities ||
        previous.dialogueHistory !== next.dialogueHistory || previous.completedEvents !== next.completedEvents
      )) onCheckpoint(createSaveSnapshot(content, next));
      previous = next;
      setState(next);
      onStateChange?.(next);
      playerPosition.current = { x: next.player.x, y: next.player.y };
    });
  }, [content, engine, onCheckpoint, onStateChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scene = content.scenes.find((entry) => entry.id === engine.state.sceneId) ?? content.scenes[0];
    if (!scene) return;
    const tile = scene.tileSize;
    const game = kaplay({
      canvas,
      width: scene.width * tile,
      height: scene.height * tile,
      crisp: true,
      pixelDensity: 1,
      background: [0, 0, 0, 0],
      stretch: true,
      letterbox: true,
      debug: false,
    });

    for (const [assetId, assetPath] of Object.entries(content.game.assets ?? {})) game.loadSprite(assetId, assetPath);

    for (const character of content.characters) {
      game.loadSprite(character.id, imageAssetSource(character.spriteSheet.src), {
        sliceX: character.spriteSheet.columns,
        sliceY: character.spriteSheet.rows,
        ...(character.spriteSheet.animations ? { anims: character.spriteSheet.animations } : {}),
      });
    }

    for (const layer of scene.layers) {
      for (let index = 0; index < layer.data.length; index += 1) {
        if ((layer.data[index] ?? -1) < 0) continue;
        const x = (index % layer.width) * tile;
        const y = Math.floor(index / layer.width) * tile;
        game.add([game.rect(tile, tile), game.pos(x, y), game.color(48, 82, 86), game.opacity(0.18)]);
      }
    }
    const placements = scene.entities.map((placement) => {
      const [kind, definitionId] = placement.target.split(":");
      const definition = kind === "character" ? content.characters.find((entry) => entry.id === definitionId) : content.interactables.find((entry) => entry.id === definitionId);
      const character = kind === "character" ? content.characters.find((entry) => entry.id === definitionId) : undefined;
      const object = character
        ? game.add([game.sprite(character.id), game.pos(placement.x, placement.y), game.area()])
        : game.add([game.rect(tile * 0.8, tile * 0.9), game.pos(placement.x, placement.y), game.color(190, 160, 105), game.area()]);
      if (character?.spriteSheet.defaultAnimation && "play" in object) object.play(character.spriteSheet.defaultAnimation);
      return { placement, object };
    });
    const playerSprite = content.game.playerSprite;
    const player = playerSprite
      ? game.add([game.sprite(playerSprite), game.pos(engine.state.player.x, engine.state.player.y), game.area()])
      : game.add([game.rect(tile * 0.65, tile * 0.8), game.pos(engine.state.player.x, engine.state.player.y), game.color(242, 226, 174), game.area()]);
    const blocked = (x: number, y: number) => scene.layers.some((layer) => {
      if (!layer.collision) return false;
      const tx = Math.floor(x / tile);
      const ty = Math.floor(y / tile);
      if (tx < 0 || ty < 0 || tx >= layer.width || ty >= layer.height) return true;
      return layer.collision[ty * layer.width + tx] === true;
    });
    let lastCommit = 0;
    game.onUpdate(() => {
      const dt = game.dt();
      const speed = content.game.settings?.movementSpeed ?? 110;
      let dx = 0;
      let dy = 0;
      if (game.isKeyDown("left") || game.isKeyDown("a")) dx -= 1;
      if (game.isKeyDown("right") || game.isKeyDown("d")) dx += 1;
      if (game.isKeyDown("up") || game.isKeyDown("w")) dy -= 1;
      if (game.isKeyDown("down") || game.isKeyDown("s")) dy += 1;
      if (dx || dy) {
        const length = Math.hypot(dx, dy) || 1;
        const nextX = playerPosition.current.x + (dx / length) * speed * dt;
        const nextY = playerPosition.current.y + (dy / length) * speed * dt;
        if (!blocked(nextX, playerPosition.current.y)) playerPosition.current.x = Math.max(0, Math.min(scene.width * tile, nextX));
        if (!blocked(playerPosition.current.x, nextY)) playerPosition.current.y = Math.max(0, Math.min(scene.height * tile, nextY));
        player.pos = game.vec2(playerPosition.current.x, playerPosition.current.y);
        game.setCamPos(playerPosition.current.x, playerPosition.current.y);
        lastCommit += dt;
        if (lastCommit >= 0.15) {
          const facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
          engine.setPlayerPosition(playerPosition.current.x, playerPosition.current.y, facing);
          lastCommit = 0;
        }
      }
      for (const { placement, object } of placements) {
        const hidden = engine.state.sceneEntities[placement.id]?.hidden === true;
        object.hidden = hidden;
      }
      if (engine.state.sceneId === scene.id) {
        const exit = scene.exits?.find((candidate) => playerPosition.current.x >= candidate.x && playerPosition.current.x <= candidate.x + candidate.width && playerPosition.current.y >= candidate.y && playerPosition.current.y <= candidate.y + candidate.height);
        if (exit) engine.enterScene(exit.sceneId, exit.spawnId);
      }
    });

    const interact = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "e") return;
      const maxDistance = content.game.settings?.interactionDistance ?? 32;
      const nearest = scene.entities
        .map((placement) => ({ placement, distance: Math.hypot(placement.x - playerPosition.current.x, placement.y - playerPosition.current.y) }))
        .filter((entry) => entry.distance <= maxDistance)
        .sort((a, b) => a.distance - b.distance)[0];
      if (!nearest) { setNotice("Nothing close enough to interact with."); return; }
      const result = engine.interact(nearest.placement.id);
      setNotice(result.ok ? "Interaction started." : result.reason);
    };
    window.addEventListener("keydown", interact);
    return () => {
      window.removeEventListener("keydown", interact);
      game.quit();
    };
  }, [content, engine, state.sceneId]);

  const activeDialogue = engine.getActiveDialogue();
  const nearbyEntities = content.scenes.find((entry) => entry.id === state.sceneId)?.entities.filter((placement) =>
    Math.hypot(placement.x - state.player.x, placement.y - state.player.y) <= (content.game.settings?.interactionDistance ?? 32),
  ) ?? [];

  const uiProps: GameUIProps = { content, state, engine };

  return (
    <section className={`narrative-portal ${className ?? ""}`} style={style} aria-label={`${content.game.name} game`}>
      <div className="narrative-portal__canvas-wrap" style={{ backgroundImage: `url("${imageAssetSource((content.scenes.find((entry) => entry.id === state.sceneId) ?? content.scenes[0]!).backgroundImage)}")` }}>
        <div className="narrative-portal__background" aria-hidden="true" />
        <canvas ref={canvasRef} aria-label="Game world" />
      </div>
      {ui?.hud ? <ui.hud {...uiProps} /> : <aside className="narrative-portal__hud">
        {ui?.header ? <ui.header {...uiProps} /> : <header><strong>{content.game.name}</strong><span>{content.scenes.find((scene) => scene.id === state.sceneId)?.name}</span></header>}
        {ui?.statusBar && <ui.statusBar {...uiProps} />}
        <p className="narrative-portal__hint">Move with WASD or arrow keys. Press E near someone or something to interact.</p>
        {nearbyEntities.map((placement) => {
          const [kind, id] = placement.target.split(":");
          const target = kind === "character" ? content.characters.find((entry) => entry.id === id) : content.interactables.find((entry) => entry.id === id);
          const label = kind === "character" ? content.characters.find((entry) => entry.id === id)?.interactionLabel ?? `Talk to ${target?.name ?? id}` : (target as { prompt?: string } | undefined)?.prompt ?? `Inspect ${target?.name ?? id}`;
          return <button key={placement.id} type="button" onClick={() => {
            const result = engine.interact(placement.id);
            setNotice(result.ok ? "Interaction started." : result.reason);
          }}>{label}</button>;
        })}
        {activeDialogue && (ui?.dialogue ? <ui.dialogue {...uiProps} dialogue={activeDialogue} /> : <div className="narrative-portal__dialogue" role="dialog" aria-label={activeDialogue.conversation.name}>
          {(() => {
            const speaker = activeDialogue.node.speakerId ? content.characters.find((entry) => entry.id === activeDialogue.node.speakerId) : undefined;
            return <div className="narrative-portal__speaker"><img src={speaker ? imageAssetSource(speaker.portrait) : undefined} alt={speaker ? `${speaker.name} portrait` : ""} /><div><strong>{speaker?.name ?? "Narration"}</strong><p>{activeDialogue.node.text}</p></div></div>;
          })()}
          {activeDialogue.choices.map((choice) => <button key={choice.id} type="button" onClick={() => engine.chooseDialogue(choice.id)}>{choice.text}</button>)}
          {!activeDialogue.choices.length && <button type="button" onClick={() => engine.chooseDialogue()}>{activeDialogue.node.nextNodeId ? "Continue" : "Close"}</button>}
        </div>)}
        {(state.notifications.at(-1)?.message ?? notice) && <p role="status" aria-live="polite">{state.notifications.at(-1)?.message ?? notice}</p>}
        <details><summary>Journal ({state.discoveries.length})</summary>{state.discoveries.length ? <ul>{state.discoveries.map((id) => <li key={id}>{content.clues.find((clue) => clue.id === id)?.journalText ?? id}</li>)}</ul> : <p>No discoveries yet.</p>}</details>
        <details><summary>Objectives</summary>{content.objectives.length ? <ul>{content.objectives.map((objective) => <li key={objective.id}>{objective.name}: {state.objectiveStatuses[objective.id] ?? objective.initialStatus ?? "locked"}</li>)}</ul> : <p>No objectives.</p>}</details>
        {ui?.inventory ? <ui.inventory {...uiProps} /> : <details><summary>Inventory ({Object.values(state.inventory).reduce((sum, quantity) => sum + quantity, 0)})</summary>
          {Object.entries(state.inventory).length ? Object.entries(state.inventory).map(([itemId, quantity]) => {
            const item = content.items.find((entry) => entry.id === itemId);
            return <div key={itemId} className="narrative-portal__inventory-item">
              <span>{item?.name ?? itemId} × {quantity}</span>
              {item?.usable && <button type="button" onClick={() => {
                const result = engine.useItem(itemId);
                setNotice(result.ok ? `Used ${item.name}.` : result.reason);
              }}>Use</button>}
              {item?.document && <details><summary>Read document</summary><h4>{item.document.title}</h4><p>{item.document.body}</p></details>}
              {selectedItem && selectedItem !== itemId && <button type="button" onClick={() => {
                const result = engine.combineItems(selectedItem, itemId);
                setNotice(result.ok ? "Items combined." : result.reason);
                if (result.ok) setSelectedItem(null);
              }}>Combine with {item?.name ?? itemId}</button>}
              {!selectedItem && <button type="button" onClick={() => setSelectedItem(itemId)}>Select to combine</button>}
              {selectedItem === itemId && <button type="button" onClick={() => setSelectedItem(null)}>Cancel combine</button>}
            </div>;
          }) : <p>Your inventory is empty.</p>}
        </details>}
        <details><summary>Relationships</summary>{content.relationships.length ? <ul>{content.relationships.map((relationship) => <li key={relationship.id}>{content.characters.find((character) => character.id === relationship.characterId)?.name ?? relationship.characterId}: {Object.entries(state.relationships[relationship.characterId] ?? {}).map(([stat, value]) => `${stat} ${value}`).join(", ")}</li>)}</ul> : <p>No tracked relationships.</p>}</details>
      </aside>}
      {ui?.overlay && <div className="narrative-portal__custom-overlay"><ui.overlay {...uiProps} /></div>}
    </section>
  );
}
