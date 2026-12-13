import { GAME_CONFIG } from "@/config/game.config";
import type { Profile } from "@/game/character/appearance";
import type { WorldId } from "@/game/events/GameEvents";
import { parseSave, type SaveData } from "@/game/save/SaveData";

/** A character of the roster, as the start screen lists it. */
export interface RosterEntry {
  readonly id: string;
  readonly profile: Profile;
  readonly level: number;
  readonly world: WorldId;
  /** When it was last saved (ms since the epoch), or 0 if unknown. */
  readonly savedAt: number;
}

type SaveConfig = typeof GAME_CONFIG.save;

/**
 * Every character of this browser, each with its own saved game, kept in localStorage: the list of their ids
 * under `rosterKey`, and each game under `slotPrefix` + its id. The single saved game of older versions
 * (`storageKey`) becomes the first character, once.
 */
export class SaveRoster {
  constructor(private readonly config: SaveConfig = GAME_CONFIG.save) {
    this.importLegacySave();
  }

  /** The characters whose game can be read, last played first. */
  list(): RosterEntry[] {
    const entries: RosterEntry[] = [];
    for (const id of this.ids()) {
      const save = this.load(id);
      if (!save) continue;
      entries.push({ id, profile: save.profile, level: save.character.level, world: save.world, savedAt: save.savedAt });
    }
    return entries.sort((a, b) => b.savedAt - a.savedAt);
  }

  /** A new character's id (its game is written by its first save). */
  createId(): string {
    const used = new Set(this.ids());
    let id: string;
    do id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    while (used.has(id));
    return id;
  }

  /** The saved game of a character, or null when there is none or it cannot be read. */
  load(id: string): SaveData | null {
    try {
      const json = localStorage.getItem(this.config.slotPrefix + id);
      return json === null ? null : parseSave(JSON.parse(json));
    } catch {
      return null;
    }
  }

  /** Writes a character's game (and adds it to the roster); returns false when the browser refused to store it. */
  save(id: string, data: SaveData): boolean {
    try {
      localStorage.setItem(this.config.slotPrefix + id, JSON.stringify(data));
      const ids = this.ids();
      if (!ids.includes(id)) localStorage.setItem(this.config.rosterKey, JSON.stringify([...ids, id]));
      return true;
    } catch {
      return false;
    }
  }

  /** Deletes a character and its game. */
  remove(id: string): void {
    try {
      localStorage.removeItem(this.config.slotPrefix + id);
      localStorage.setItem(this.config.rosterKey, JSON.stringify(this.ids().filter((other) => other !== id)));
    } catch {
      // Storage unavailable: nothing to delete.
    }
  }

  private ids(): string[] {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(this.config.rosterKey) ?? "[]");
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
    } catch {
      return [];
    }
  }

  /** Moves the game saved by an older version (a single slot) into the roster, as a character of its own. */
  private importLegacySave(): void {
    try {
      const json = localStorage.getItem(this.config.storageKey);
      if (json === null) return;
      const save = parseSave(JSON.parse(json));
      if (save && this.save(this.createId(), save)) localStorage.removeItem(this.config.storageKey);
    } catch {
      // Unreadable: left where it is.
    }
  }
}
