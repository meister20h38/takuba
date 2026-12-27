import { TableScene } from "./components/scene/TableScene";
import { TopBar } from "./components/hud/TopBar";
import { BottomHud } from "./components/hud/BottomHud";
import { GameSwitcherModal } from "./components/hud/GameSwitcherModal";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";

export function App() {
  useKeyboardShortcuts();

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-stone-950">
      <TableScene />
      <TopBar />
      <BottomHud />
      <GameSwitcherModal />
    </main>
  );
}

export default App;
