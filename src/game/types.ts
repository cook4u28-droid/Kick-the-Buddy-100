export type CharacterId =
  | 'buddy'
  | 'super_buddy'
  | 'ninja_buddy'
  | 'robo_buddy'
  | 'viking_buddy'
  | 'astro_buddy'
  | 'pirate_buddy'
  | 'dragon_buddy';

export type PowerUpType =
  | 'mushroom'
  | 'fire'
  | 'star'
  | 'magnet'
  | 'spring';

export type MonsterType =
  | 'goober'
  | 'spiky'
  | 'chomper'
  | 'batbot'
  | 'mojo_jojo'
  | 'devil'
  | 'boss';

export type DialogueSpeaker =
  | 'princess_buddy'
  | 'buddy'
  | 'mojo_jojo'
  | 'devil';

export interface DialogueMessage {
  speaker: DialogueSpeaker;
  speakerName: string;
  text: string;
  lineIndex: number;
  totalLines: number;
}

export type GameStatus =
  | 'MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  origin: string;
  tagline: string;
  perk: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinColor: string;
  speedMul: number;
  jumpMul: number;
  attackMul: number;
  maxHpBonus: number;
  doubleJump: boolean;
  coinMagnetRadius: number;
  fireBreathOnKick: boolean;
}

export interface PlayerSlotConfig {
  playerIndex: number; // 0..4
  characterId: CharacterId;
  isBot: boolean;
}

export interface PlayerHudState {
  playerIndex: number;
  characterId: CharacterId;
  name: string;
  isBot: boolean;
  hp: number;
  maxHp: number;
  score: number;
  coins: number;
  activePowerUp: PowerUpType | null;
  powerUpTimer: number;
  alive: boolean;
  respawningTimer: number;
  accentColor: string;
}

export interface HudSnapshot {
  status: GameStatus;
  level: number;
  worldNumber: number;
  worldName: string;
  isBossLevel: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossName: string;
  totalScore: number;
  totalCoins: number;
  respawnsUsed: number;
  maxRespawns: number;
  comboCount: number;
  levelProgress: number; // 0..1
  timeElapsed: number;
  bannerText: string | null;
  dialogue: DialogueMessage | null;
  players: PlayerHudState[];
  isNewHighScore: boolean;
}

export interface HighScoreEntry {
  id: string;
  score: number;
  levelReached: number;
  characterId: CharacterId;
  characterName: string;
  playerCount: number;
  wonGame: boolean;
  dateIso: string;
}
