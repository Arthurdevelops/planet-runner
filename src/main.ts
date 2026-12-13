import "./styles/main.css";
import { Game, type PlayedCharacter } from "@/app/Game";
import { SaveRoster } from "@/app/SaveRoster";
import { StartScreen } from "@/ui/start/StartScreen";

function mount(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id} element in index.html`);
  return element;
}

const mounts = { viewport: mount("viewport"), ui: mount("ui") };
const roster = new SaveRoster();
let game: Game | null = null;
let startScreen: StartScreen | null = null;

/** The start screen: pick a character or create one. */
function showStart(): void {
  startScreen = new StartScreen(mounts.ui, roster, play);
}

/** Plays a character until the player goes back to the start screen (the game saves itself first). */
function play(character: PlayedCharacter): void {
  startScreen?.dispose();
  startScreen = null;
  game = new Game(mounts, character, roster, () => {
    game?.dispose();
    game = null;
    showStart();
  });
  game.start();
}

showStart();

// Tear everything down on hot reload instead of stacking renderers and listeners.
import.meta.hot?.dispose(() => {
  game?.dispose();
  startScreen?.dispose();
});
