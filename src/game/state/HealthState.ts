import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";

/**
 * Player health: lowered by `player:hit`, restored by sleeping (`sleep:finished`): fully in a tent, partially
 * after fainting; and by the healing spell (`player:healed`). Its maximum follows the outfit worn
 * (`character:changed`): a higher one leaves the health as it is, a lower one caps it.
 * Publishes `health:changed` and `player:fainted` at 0.
 */
export class HealthState implements Disposable {
  private health: number;
  private maximum: number;
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.health,
  ) {
    this.health = config.max;
    this.maximum = config.max;
    this.unsubscribers = [
      events.on("player:hit", ({ damage }) => this.damage(damage)),
      events.on("sleep:finished", ({ reason }) => this.heal(reason === "tent" ? this.maximum : config.faintRecovery)),
      events.on("player:healed", ({ amount }) => this.heal(amount)),
      events.on("character:changed", ({ maxHealth }) => this.setMax(maxHealth)),
    ];
  }

  get current(): number {
    return this.health;
  }

  get max(): number {
    return this.maximum;
  }

  damage(amount: number): void {
    if (this.health === 0) return;
    this.health = Math.max(0, this.health - amount);
    this.publish();
    if (this.health === 0) this.events.emit("player:fainted", {});
  }

  heal(amount: number): void {
    const health = Math.min(this.maximum, this.health + amount);
    if (health === this.health) return;
    this.health = health;
    this.publish();
  }

  /** Puts back the health of a saved game; saved while fainted (0), the player wakes up as after fainting. */
  restore(health: number): void {
    this.health = health > 0 ? Math.min(health, this.maximum) : this.config.faintRecovery;
    this.publish();
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  private setMax(max: number): void {
    if (max === this.maximum) return;
    this.maximum = max;
    this.health = Math.min(this.health, max);
    this.publish();
  }

  private publish(): void {
    this.events.emit("health:changed", { health: this.health, max: this.maximum });
  }
}
