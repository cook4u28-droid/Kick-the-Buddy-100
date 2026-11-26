import React, { useState } from 'react';
import {
  Bot,
  Crown,
  Flame,
  Gamepad2,
  Keyboard,
  Play,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHARACTER_MAP, CHARACTER_ROSTER, PLAYER_CONTROLS } from '../game/characters';
import { soundEngine } from '../game/audio';
import { HighScoreEntry, PlayerSlotConfig } from '../game/types';

interface PlayMenuProps {
  slots: PlayerSlotConfig[];
  onChangeSlots: (slots: PlayerSlotConfig[]) => void;
  startLevel: number;
  maxUnlockedLevel: number;
  onChangeStartLevel: (lvl: number) => void;
  highScores: HighScoreEntry[];
  muted: boolean;
  onToggleMute: () => void;
  onStartGame: () => void;
}

export const PlayMenu: React.FC<PlayMenuProps> = ({
  slots,
  onChangeSlots,
  startLevel,
  maxUnlockedLevel,
  onChangeStartLevel,
  highScores,
  muted,
  onToggleMute,
  onStartGame,
}) => {
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<'setup' | 'scores'>('setup');

  const playerCount = slots.length;
  const activeSlot = slots[activeSlotIdx] ?? slots[0];
  const activeChar = CHARACTER_MAP[activeSlot.characterId];

  const handlePlayerCount = (count: number) => {
    soundEngine.playUiClick();
    if (count === playerCount) return;
    if (count < playerCount) {
      const next = slots.slice(0, count);
      onChangeSlots(next);
      if (activeSlotIdx >= count) setActiveSlotIdx(count - 1);
    } else {
      const next = [...slots];
      for (let i = playerCount; i < count; i++) {
        const defaultChar = CHARACTER_ROSTER[i % CHARACTER_ROSTER.length].id;
        next.push({
          playerIndex: i,
          characterId: defaultChar,
          isBot: true, // Default P2-P5 to AI Buddy so solo users can immediately enjoy 2-5P co-op, toggleable to Human!
        });
      }
      onChangeSlots(next);
    }
  };

  const handleSelectCharacter = (charId: (typeof CHARACTER_ROSTER)[number]['id']) => {
    soundEngine.playUiClick();
    const next = slots.map((s, idx) =>
      idx === activeSlotIdx ? { ...s, characterId: charId } : s,
    );
    onChangeSlots(next);
  };

  const handleToggleBot = (idx: number) => {
    if (idx === 0) return; // P1 is always human
    soundEngine.playUiClick();
    const next = slots.map((s, i) => (i === idx ? { ...s, isBot: !s.isBot } : s));
    onChangeSlots(next);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 md:p-8 pointer-events-none">
      {/* Top Row: Title Lockup + Audio & Tab Switch */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto max-w-xl">
          {/* Bespoke inline SVG title lockup */}
          <svg
            viewBox="0 0 540 96"
            className="w-72 sm:w-96 md:w-[440px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
            role="img"
            aria-label="Buddy World 100"
          >
            <defs>
              <linearGradient id="bwTitleGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="55%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#dc2626" />
              </linearGradient>
            </defs>
            <rect
              x="4"
              y="8"
              width="532"
              height="80"
              rx="16"
              fill="#0f172a"
              fillOpacity="0.88"
              stroke="#fbbf24"
              strokeWidth="4"
            />
            <text
              x="28"
              y="62"
              fill="url(#bwTitleGrad)"
              fontFamily="Bricolage Grotesque, sans-serif"
              fontWeight="800"
              fontSize="44"
              letterSpacing="-1"
            >
              BUDDY WORLD 100
            </text>
            <circle cx="496" cy="48" r="18" fill="#ef4444" stroke="#fef08a" strokeWidth="3" />
            <path d="M488 41 L504 55 M504 41 L488 55" stroke="#fef08a" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
          <p className="mt-2 text-sm font-medium text-slate-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
            Princess Castle (2-15) · Dark Lava Castle (16-49) · Hell World &amp; Mojo Jojo (50-94) · Defeat The Devil (95-100)
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center bg-slate-950/90 border border-slate-700/80 rounded-lg p-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab('setup');
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'setup'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              Play Menu
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab('scores');
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'scores'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              High Scores
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-700/80 text-slate-100 hover:border-amber-400 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Main Interactive Card (Positioned left/bottom-left so right 3D diorama stays clearly visible) */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-4 my-auto lg:my-0">
        {activeTab === 'setup' ? (
          <div className="pointer-events-auto w-full max-w-2xl bg-slate-950/92 border border-slate-700/80 rounded-xl p-5 shadow-2xl">
            {/* Mode Selector: Single vs Multiplayer (2-5 players) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <div className="text-xs font-semibold text-amber-300">Players</div>
                <div className="text-sm text-slate-300">
                  Single Player or 2–5 Player Co-op
                </div>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-lg border border-slate-800">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => handlePlayerCount(n)}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      playerCount === n
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {n === 1 ? <Gamepad2 className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
                    {n === 1 ? '1P Solo' : `${n}P`}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Player Slots Strip */}
            <div className="mt-4 flex flex-wrap gap-2">
              {slots.map((slot, idx) => {
                const c = CHARACTER_MAP[slot.characterId];
                const isSelected = idx === activeSlotIdx;
                return (
                  <div
                    key={slot.playerIndex}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-slate-800 border-amber-400'
                        : 'bg-slate-900/90 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        setActiveSlotIdx(idx);
                      }}
                      className="flex items-center gap-2 text-left cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: c.secondaryColor }}
                      />
                      <div>
                        <div className="text-xs font-bold text-white whitespace-nowrap">
                          P{idx + 1} · {c.name}
                        </div>
                        <div className="text-[11px] text-slate-400 whitespace-nowrap">
                          {idx === 0 ? 'Arrow Keys' : slot.isBot ? 'AI Buddy' : PLAYER_CONTROLS[idx].hint}
                        </div>
                      </div>
                    </button>

                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => handleToggleBot(idx)}
                        title="Toggle Human Keyboard or AI Buddy"
                        className={`ml-1 px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                          slot.isBot
                            ? 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                        }`}
                      >
                        {slot.isBot ? <Bot className="w-3 h-3" /> : <Keyboard className="w-3 h-3" />}
                        {slot.isBot ? 'AI' : 'Key'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Character Roster Grid */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-300">
                  Choose Character for Player {activeSlotIdx + 1}
                </span>
                <span className="text-xs text-amber-300 font-medium">
                  {activeChar.name} — {activeChar.perk}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CHARACTER_ROSTER.map((char) => {
                  const selected = activeSlot.characterId === char.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => handleSelectCharacter(char.id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-400/15 border-amber-400 text-white'
                          : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold truncate">{char.name}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20"
                          style={{ backgroundColor: char.secondaryColor }}
                        />
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                        {char.origin}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Start Bar: Level Selector + Start CTA */}
            <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <label htmlFor="start-level-select" className="text-xs font-semibold text-slate-300">
                  Start Level
                </label>
                <select
                  id="start-level-select"
                  value={startLevel}
                  onChange={(e) => onChangeStartLevel(Number(e.target.value))}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono-num text-white focus:outline-none focus:border-amber-400"
                >
                  {Array.from({ length: maxUnlockedLevel }, (_, i) => i + 1).map((lvl) => (
                    <option key={lvl} value={lvl}>
                      Level {lvl}{' '}
                      {lvl === 1
                        ? '(Meadow)'
                        : lvl <= 15
                          ? '(Princess Castle)'
                          : lvl <= 49
                            ? '(Dark Lava Castle)'
                            : lvl <= 94
                              ? lvl % 10 === 0
                                ? '(Hell · Mojo Jojo)'
                                : '(Hell World)'
                              : '(Defeat The Devil)'}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-400">
                  Unlocked: {maxUnlockedLevel}/100
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  onStartGame();
                }}
                className="px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm tracking-tight flex items-center gap-2 shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                Start Adventure
              </button>
            </div>
          </div>
        ) : (
          /* High Scores Tab */
          <div className="pointer-events-auto w-full max-w-2xl bg-slate-950/92 border border-slate-700/80 rounded-xl p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <h2 className="text-base font-display font-bold text-white">
                  Top High Scores
                </h2>
              </div>
              <span className="text-xs text-slate-400">Saved Locally</span>
            </div>

            <div className="mt-3 divide-y divide-slate-800/80 max-h-72 overflow-y-auto">
              {highScores.map((entry, i) => (
                <div
                  key={entry.id}
                  className="py-2.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 text-center font-mono-num font-bold ${
                        i === 0 ? 'text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate flex items-center gap-1.5">
                        {entry.characterName}
                        {entry.wonGame && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Level {entry.levelReached}/100 · {entry.playerCount}P · {entry.dateIso}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num font-bold text-amber-300 text-sm shrink-0">
                    {entry.score.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  onStartGame();
                }}
                className="px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                Play Now
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Single Flat Control Hint Line */}
      <div className="flex items-center justify-between text-xs text-slate-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
        <span>Arrow Keys Move &amp; Jump · Down Fast-Fall · Space Kick / Fireball · Esc Pause</span>
        <span className="hidden sm:inline font-mono-num text-slate-300">
          Goal: Clear Level 100
        </span>
      </div>
    </div>
  );
};
