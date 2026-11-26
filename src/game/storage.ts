import { CharacterId, HighScoreEntry } from './types';

const HIGH_SCORES_KEY = 'buddy_world_100_highscores_v1';
const PROGRESS_KEY = 'buddy_world_100_progress_v1';

const DEFAULT_SCORES: HighScoreEntry[] = [
  {
    id: 'seed-1',
    score: 24500,
    levelReached: 25,
    characterId: 'super_buddy',
    characterName: 'Super Buddy',
    playerCount: 1,
    wonGame: false,
    dateIso: '2026-11-20',
  },
  {
    id: 'seed-2',
    score: 18200,
    levelReached: 18,
    characterId: 'buddy',
    characterName: 'Buddy',
    playerCount: 2,
    wonGame: false,
    dateIso: '2026-11-22',
  },
  {
    id: 'seed-3',
    score: 12400,
    levelReached: 12,
    characterId: 'ninja_buddy',
    characterName: 'Ninja Buddy',
    playerCount: 1,
    wonGame: false,
    dateIso: '2026-11-24',
  },
];

export function loadHighScores(): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(HIGH_SCORES_KEY);
    if (!raw) return DEFAULT_SCORES;
    const parsed = JSON.parse(raw) as HighScoreEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SCORES;
    return parsed.sort((a, b) => b.score - a.score).slice(0, 10);
  } catch {
    return DEFAULT_SCORES;
  }
}

export function saveHighScore(entry: Omit<HighScoreEntry, 'id' | 'dateIso'>): {
  scores: HighScoreEntry[];
  isNewBest: boolean;
} {
  const existing = loadHighScores();
  const prevBest = existing.length > 0 ? existing[0].score : 0;
  const full: HighScoreEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dateIso: new Date().toISOString().slice(0, 10),
  };
  const updated = [...existing, full]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  try {
    localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return {
    scores: updated,
    isNewBest: full.score > prevBest && full.score > 0,
  };
}

export function loadBestUnlockedLevel(): number {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return 1;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 1 && n <= 100 ? Math.floor(n) : 1;
  } catch {
    return 1;
  }
}

export function saveBestUnlockedLevel(level: number): void {
  try {
    const current = loadBestUnlockedLevel();
    if (level > current) {
      localStorage.setItem(PROGRESS_KEY, String(Math.min(100, Math.floor(level))));
    }
  } catch {
    // Ignore
  }
}

export function getTopScoreValue(): number {
  const list = loadHighScores();
  return list.length > 0 ? list[0].score : 0;
}

export function clearHighScores(): HighScoreEntry[] {
  try {
    localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(DEFAULT_SCORES));
  } catch {
    // Ignore
  }
  return DEFAULT_SCORES;
}

export function formatCharacterScoreLabel(id: CharacterId): string {
  return id.replace('_', ' ');
}
