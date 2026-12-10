import { GAME_CONFIG } from "@/config/game.config";
import { parseSave, type SaveData } from "@/game/save/SaveData";

/** The single saved game, kept in the browser's localStorage. */
export class SaveSlot {
  constructor(private readonly key = GAME_CONFIG.save.storageKey) {}

  /** The saved game, or null when there is none or it cannot be read (a new game starts). */
  load(): SaveData | null {
    try {
      const json = localStorage.getItem(this.key);
      return json === null ? null : parseSave(JSON.parse(json));
    } catch {
      return null;
    }
  }

  /** Overwrites the saved game; returns false when the browser refused to store it. */
  save(data: SaveData): boolean {
    try {
      localStorage.setItem(this.key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
}
