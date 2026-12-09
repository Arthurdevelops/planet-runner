import "./styles/main.css";
import { Game } from "@/app/Game";

function mount(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id} element in index.html`);
  return element;
}

const game = new Game({ viewport: mount("viewport"), ui: mount("ui") });
game.start();

// Tear the whole game down on hot reload instead of stacking renderers and listeners.
import.meta.hot?.dispose(() => game.dispose());
