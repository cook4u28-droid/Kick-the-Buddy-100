/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PlayMenu } from './components/PlayMenu';
import { soundEngine } from './game/audio';
import { BuddyWorldEngine } from './game/engine';
import { loadBestUnlockedLevel, loadHighScores } from './game/storage';
import { HighScoreEntry, HudSnapshot, PlayerSlotConfig } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  status: 'MENU',
  level: 1,
  worldNumber: 1,
  worldName: 'Toybox Meadow',
  isBossLevel: false,
  bossHp: 0,
  bossMaxHp: 0,
  bossName: '',
  totalScore: 0,
  totalCoins: 0,
  respawnsUsed: 0,
  maxRespawns: 5,
  comboCount: 0,
  levelProgress: 0,
  timeElapsed: 0,
  bannerText: null,
  dialogue: null,
  players: [],
  isNewHighScore: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BuddyWorldEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [slots, setSlots] = useState<PlayerSlotConfig[]>([
    { playerIndex: 0, characterId: 'buddy', isBot: false },
  ]);
  const [startLevel, setStartLevel] = useState<number>(1);
  const [maxUnlockedLevel, setMaxUnlockedLevel] = useState<number>(() =>
    loadBestUnlockedLevel(),
  );
  const [highScores, setHighScores] = useState<HighScoreEntry[]>(() =>
    loadHighScores(),
  );
  const [muted, setMuted] = useState(false);

  const refreshRecords = useCallback(() => {
    setHighScores(loadHighScores());
    setMaxUnlockedLevel(loadBestUnlockedLevel());
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new BuddyWorldEngine(
      mountEl,
      (snapshot) => {
        setHud(snapshot);
      },
      refreshRecords,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [refreshRecords]);

  const handleChangeSlots = useCallback((nextSlots: PlayerSlotConfig[]) => {
    setSlots(nextSlots);
    engineRef.current?.previewMenuCharacters(nextSlots);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleStartGame = useCallback(() => {
    engineRef.current?.startNewGame(slots, startLevel);
  }, [slots, startLevel]);

  const handleRestartFromLevelOne = useCallback(() => {
    soundEngine.playUiClick();
    engineRef.current?.startNewGame(slots, 1);
  }, [slots]);

  const handleReturnMenu = useCallback(() => {
    soundEngine.playUiClick();
    refreshRecords();
    engineRef.current?.returnToMenu();
  }, [refreshRecords]);

  // Allow Enter to start when on the MENU screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' && hud.status === 'MENU') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'SELECT' && activeTag !== 'BUTTON') {
          handleStartGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.status, handleStartGame]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Buddy World 100 3D Game Canvas"
      />

      {hud.status === 'MENU' ? (
        <PlayMenu
          slots={slots}
          onChangeSlots={handleChangeSlots}
          startLevel={startLevel}
          maxUnlockedLevel={maxUnlockedLevel}
          onChangeStartLevel={setStartLevel}
          highScores={highScores}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartGame={handleStartGame}
        />
      ) : (
        <GameHud
          hud={hud}
          muted={muted}
          highScores={highScores}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pauseGame()}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={handleRestartFromLevelOne}
          onReturnMenu={handleReturnMenu}
          onAdvanceDialogue={() => engineRef.current?.advanceDialogue()}
          onDismissDialogue={() => engineRef.current?.dismissDialogue()}
        />
      )}
    </div>
  );
}
