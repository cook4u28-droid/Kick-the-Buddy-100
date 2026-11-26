import React from 'react';
import {
  Coins,
  Crown,
  Heart,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HighScoreEntry, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  highScores: HighScoreEntry[];
  onToggleMute: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnMenu: () => void;
  onAdvanceDialogue: () => void;
  onDismissDialogue: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  highScores,
  onToggleMute,
  onPause,
  onResume,
  onRestart,
  onReturnMenu,
  onAdvanceDialogue,
  onDismissDialogue,
}) => {
  const respawnsLeft = Math.max(0, hud.maxRespawns - hud.respawnsUsed);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4">
      {/* Top Perimeter Status Strip (Low-Occlusion) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Left: Level, Score, Coins, Respawns */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-4 bg-slate-950/88 border border-slate-700/75 rounded-lg px-4 py-2 text-xs text-slate-100">
          <div>
            <div className="text-[10px] text-slate-400">
              World {hud.worldNumber} · {hud.worldName}
            </div>
            <div className="font-display font-bold text-sm text-amber-300 font-mono-num">
              Level {hud.level} / 100
            </div>
          </div>

          <div className="h-6 w-px bg-slate-800" />

          <div>
            <div className="text-[10px] text-slate-400">Score</div>
            <div className="font-mono-num font-bold text-sm text-white">
              {hud.totalScore.toLocaleString()}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-mono-num font-bold text-sm">{hud.totalCoins}</span>
          </div>

          <div className="h-6 w-px bg-slate-800" />

          {/* 5 Respawns Counter */}
          <div className="flex items-center gap-2">
            <Heart
              className={`w-4 h-4 ${
                respawnsLeft <= 1 ? 'text-rose-500 fill-rose-500' : 'text-emerald-400 fill-emerald-400'
              }`}
            />
            <div>
              <div className="text-[10px] text-slate-400">Respawns</div>
              <div
                className={`font-mono-num font-bold text-xs ${
                  respawnsLeft === 0 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {respawnsLeft} left ({hud.respawnsUsed}/{hud.maxRespawns} used)
              </div>
            </div>
          </div>

          {hud.comboCount > 1 && (
            <>
              <div className="h-6 w-px bg-slate-800" />
              <div className="font-display font-extrabold text-xs text-orange-400">
                {hud.comboCount}x COMBO
              </div>
            </>
          )}
        </div>

        {/* Right: Active Players HP + Audio/Pause buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden md:flex items-center gap-2 bg-slate-950/88 border border-slate-700/75 rounded-lg px-3 py-1.5">
            {hud.players.map((pl) => (
              <div key={pl.playerIndex} className="flex items-center gap-1.5 text-xs pr-2 last:pr-0 border-r last:border-r-0 border-slate-800">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: pl.accentColor }}
                />
                <span className="font-semibold text-slate-200">
                  P{pl.playerIndex + 1}
                </span>
                <span className="font-mono-num text-[11px] text-rose-400">
                  {pl.hp}/{pl.maxHp}HP
                </span>
                {pl.activePowerUp && (
                  <span className="text-[10px] text-sky-300 font-semibold uppercase">
                    {pl.activePowerUp}
                  </span>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2.5 rounded-lg bg-slate-950/88 border border-slate-700/75 text-slate-100 hover:border-amber-400 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          {hud.status === 'PLAYING' && (
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="p-2.5 rounded-lg bg-slate-950/88 border border-slate-700/75 text-slate-100 hover:border-amber-400 transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Boss Health Bar or Floating Event Banner */}
      <div className="flex flex-col items-center gap-2 my-auto pointer-events-none">
        {hud.isBossLevel && hud.bossHp > 0 && hud.status === 'PLAYING' && (
          <div className="w-72 sm:w-96 bg-slate-950/90 border border-rose-500/60 rounded-lg px-3.5 py-2">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-display font-bold text-rose-300 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                {hud.bossName}
              </span>
              <span className="font-mono-num text-rose-200">
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-transform duration-150 origin-left"
                style={{
                  transform: `scaleX(${Math.max(0, hud.bossHp / Math.max(1, hud.bossMaxHp))})`,
                }}
              />
            </div>
          </div>
        )}

        {hud.bannerText && hud.status === 'PLAYING' && (
          <div className="bg-slate-950/90 border border-amber-400/70 rounded-lg px-5 py-2 text-sm font-display font-extrabold text-amber-300 shadow-xl">
            {hud.bannerText}
          </div>
        )}

        {/* Comic Speech Bubble 🗯 Story Dialogue */}
        {hud.dialogue && hud.status === 'PLAYING' && (
          <div className="pointer-events-auto relative max-w-lg w-full bg-white text-slate-950 border-4 border-slate-950 rounded-2xl px-4 py-3 shadow-[0_8px_0_rgba(15,23,42,0.85)]">
            {/* Speech bubble pointer tail */}
            <div
              className="absolute -bottom-3 left-10 w-5 h-5 bg-white border-r-4 border-b-4 border-slate-950 rotate-45"
              aria-hidden="true"
            />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="text-base leading-none">
                    🗯
                  </span>
                  <span
                    className={`text-xs font-display font-extrabold uppercase tracking-wide ${
                      hud.dialogue.speaker === 'princess_buddy'
                        ? 'text-pink-600'
                        : hud.dialogue.speaker === 'mojo_jojo'
                          ? 'text-purple-700'
                          : hud.dialogue.speaker === 'devil'
                            ? 'text-rose-600'
                            : 'text-amber-700'
                    }`}
                  >
                    {hud.dialogue.speakerName}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-500">
                    {hud.dialogue.lineIndex + 1}/{hud.dialogue.totalLines}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold leading-snug text-slate-900">
                  {hud.dialogue.text}
                </p>
              </div>
              <div className="flex flex-col gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onAdvanceDialogue}
                  className="px-2.5 py-1 rounded-md bg-slate-950 hover:bg-slate-800 text-amber-300 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                >
                  {hud.dialogue.lineIndex + 1 < hud.dialogue.totalLines
                    ? 'Next (E)'
                    : 'OK (E)'}
                </button>
                <button
                  type="button"
                  onClick={onDismissDialogue}
                  className="px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Skip
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Progress Bar & Flat Control Hint */}
      <div className="flex items-center justify-between gap-4 text-xs text-slate-200">
        <div className="flex items-center gap-2 bg-slate-950/85 border border-slate-800 rounded-lg px-3 py-1.5">
          <span className="text-[11px] text-slate-400">Flag</span>
          <div className="w-28 h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${Math.round(hud.levelProgress * 100)}%` }}
            />
          </div>
          <span className="font-mono-num text-[11px] text-amber-300">
            {Math.round(hud.levelProgress * 100)}%
          </span>
        </div>

        <span className="hidden sm:inline drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          Arrows Move/Jump · Down Fast-Fall · Space Kick/Fire · Stomp Heads!
        </span>
      </div>

      {/* Modals: PAUSED / LEVEL_CLEAR / GAME_OVER / VICTORY */}
      {hud.status === 'PAUSED' && (
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-xl p-6 text-center shadow-2xl">
            <h2 className="text-2xl font-display font-extrabold text-white">Paused</h2>
            <p className="mt-1 text-xs text-slate-400">
              Level {hud.level} / 100 · {respawnsLeft} Respawns Remaining
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Restart from Level 1
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="w-full py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-300 font-semibold text-sm cursor-pointer"
              >
                Back to Play Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {hud.status === 'LEVEL_CLEAR' && (
        <div className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none">
          <div className="bg-slate-950/92 border-2 border-amber-400 rounded-xl px-8 py-5 text-center shadow-2xl">
            <div className="text-xs font-semibold text-emerald-400">
              World {hud.worldNumber} · {hud.worldName}
            </div>
            <h2 className="mt-1 text-3xl font-display font-extrabold text-amber-300">
              Level {hud.level} Clear!
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Advancing to Level {hud.level + 1}...
            </p>
          </div>
        </div>
      )}

      {hud.status === 'GAME_OVER' && (
        <div className="fixed inset-0 bg-slate-950/82 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/60 rounded-xl p-6 text-center shadow-2xl">
            <h2 className="text-3xl font-display font-extrabold text-rose-400">
              Game Over
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              All 5 respawns were used!
            </p>

            {hud.isNewHighScore && (
              <div className="mt-3 py-1.5 px-3 rounded-lg bg-amber-400/15 border border-amber-400/50 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                New High Score!
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3 bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-left">
              <div>
                <div className="text-[11px] text-slate-400">Final Score</div>
                <div className="font-mono-num text-lg font-bold text-amber-300">
                  {hud.totalScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Level Reached</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {hud.level} / 100
                </div>
              </div>
            </div>

            {highScores.length > 0 && (
              <div className="mt-3 text-xs text-slate-400">
                Top Record: <span className="font-mono-num text-slate-200 font-bold">{highScores[0].score.toLocaleString()}</span> (Level {highScores[0].levelReached})
              </div>
            )}

            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex-1 py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Game
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="py-2.5 px-4 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                Play Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {hud.status === 'VICTORY' && (
        <div className="fixed inset-0 bg-slate-950/85 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-md bg-slate-900 border-2 border-amber-400 rounded-xl p-6 text-center shadow-2xl">
            <div className="mx-auto w-12 h-12 rounded-full bg-amber-400/20 flex items-center justify-center text-amber-400">
              <Crown className="w-7 h-7" />
            </div>
            <h2 className="mt-3 text-3xl font-display font-extrabold text-amber-300">
              You Win!
            </h2>
            <p className="mt-1 text-sm text-slate-200">
              All 100 Levels Conquered! You defeated Mojo Jojo and The Devil, saved Princess Buddy, and rescued the world!
            </p>

            {hud.isNewHighScore && (
              <div className="mt-3 py-1.5 px-3 rounded-lg bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                New #1 All-Time High Score!
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3 bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-left">
              <div>
                <div className="text-[11px] text-slate-400">Victory Score</div>
                <div className="font-mono-num text-lg font-bold text-amber-300">
                  {hud.totalScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Respawns Used</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {hud.respawnsUsed} / {hud.maxRespawns}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex-1 py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="py-2.5 px-4 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                Play Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
