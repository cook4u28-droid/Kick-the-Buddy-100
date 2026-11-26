import { MonsterType, PowerUpType } from './types';

export interface WorldTheme {
  worldNumber: number;
  zoneId: 'meadow' | 'princess_castle' | 'lava_castle' | 'hell_world' | 'devil_sanctum';
  name: string;
  skyHex: string;
  fogHex: string;
  topColor: string;
  groundColor: string;
  pipeColor: string;
  accentHex: string;
  hasLavaFloor: boolean;
}

export interface GroundSegment {
  x1: number;
  x2: number;
  topY: number;
}

export interface BlockSpec {
  id: number;
  x: number;
  y: number;
  kind: 'brick' | 'mystery' | 'solid';
  reward: 'coin' | PowerUpType | 'none';
}

export interface PipeSpec {
  x: number;
  baseY: number;
  height: number;
  hasChomper: boolean;
}

export interface CoinSpec {
  id: number;
  x: number;
  y: number;
}

export interface MonsterSpec {
  id: number;
  type: MonsterType;
  x: number;
  y: number;
  patrolMinX: number;
  patrolMaxX: number;
  hp: number;
  speed: number;
  scale: number;
}

export interface LevelSpec {
  levelNumber: number;
  theme: WorldTheme;
  length: number;
  checkpointX: number;
  goalX: number;
  isBossLevel: boolean;
  bossName: string;
  hasPrincessNpc: boolean;
  groundSegments: GroundSegment[];
  blocks: BlockSpec[];
  pipes: PipeSpec[];
  coins: CoinSpec[];
  monsters: MonsterSpec[];
}

const WORLD_THEMES: Record<WorldTheme['zoneId'], WorldTheme> = {
  meadow: {
    worldNumber: 1,
    zoneId: 'meadow',
    name: 'Toybox Meadow',
    skyHex: '#60a5fa',
    fogHex: '#93c5fd',
    topColor: '#22c55e',
    groundColor: '#854d0e',
    pipeColor: '#16a34a',
    accentHex: '#facc15',
    hasLavaFloor: false,
  },
  princess_castle: {
    worldNumber: 2,
    zoneId: 'princess_castle',
    name: 'Princess Castle',
    skyHex: '#fda4af',
    fogHex: '#fecdd3',
    topColor: '#f59e0b',
    groundColor: '#9f1239',
    pipeColor: '#ec4899',
    accentHex: '#fde047',
    hasLavaFloor: false,
  },
  lava_castle: {
    worldNumber: 3,
    zoneId: 'lava_castle',
    name: 'Downstairs Lava Castle',
    skyHex: '#1c1018',
    fogHex: '#450a0a',
    topColor: '#991b1b',
    groundColor: '#1e1b2e',
    pipeColor: '#b45309',
    accentHex: '#fb923c',
    hasLavaFloor: true,
  },
  hell_world: {
    worldNumber: 4,
    zoneId: 'hell_world',
    name: 'Hell World',
    skyHex: '#2b0505',
    fogHex: '#7f1d1d',
    topColor: '#dc2626',
    groundColor: '#18181b',
    pipeColor: '#7e22ce',
    accentHex: '#facc15',
    hasLavaFloor: true,
  },
  devil_sanctum: {
    worldNumber: 5,
    zoneId: 'devil_sanctum',
    name: "Devil's Sanctum",
    skyHex: '#090306',
    fogHex: '#4c0519',
    topColor: '#e11d48',
    groundColor: '#09090b',
    pipeColor: '#be123c',
    accentHex: '#fde047',
    hasLavaFloor: true,
  },
};

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getWorldTheme(levelNumber: number): WorldTheme {
  if (levelNumber <= 1) return WORLD_THEMES.meadow;
  if (levelNumber <= 15) return WORLD_THEMES.princess_castle;
  if (levelNumber <= 49) return WORLD_THEMES.lava_castle;
  if (levelNumber <= 94) return WORLD_THEMES.hell_world;
  return WORLD_THEMES.devil_sanctum;
}

export function generateLevel(levelNumber: number): LevelSpec {
  const clamped = Math.max(1, Math.min(100, Math.floor(levelNumber)));
  const rng = createRng(clamped * 7919 + 1337);
  const theme = getWorldTheme(clamped);

  // Boss encounters: every 10th level, PLUS Mojo Jojo in Hell World (50,60,70,80,90)
  // and The Devil across Levels 95-100!
  const isDevilStage = clamped >= 95;
  const isMojoBossStage = clamped >= 50 && clamped < 95 && clamped % 10 === 0;
  const isCastleBossStage = clamped < 50 && clamped % 10 === 0;
  const isBossLevel = isDevilStage || isMojoBossStage || isCastleBossStage || clamped === 15;

  let bossName = 'Castle Warden';
  let bossType: MonsterType = 'boss';

  if (isDevilStage) {
    bossType = 'devil';
    bossName =
      clamped === 100
        ? 'THE DEVIL (FINAL FORM)'
        : `THE DEVIL · PHASE ${clamped - 94}`;
  } else if (isMojoBossStage) {
    bossType = 'mojo_jojo';
    bossName = `MOJO JOJO (HELL COMMANDER LV.${clamped})`;
  } else if (clamped === 15) {
    bossType = 'boss';
    bossName = 'Royal Gatekeeper';
  } else if (clamped < 15) {
    bossName = 'Castle Stone Crusher';
  } else {
    bossName = `Lava Citadel Warden ${Math.floor(clamped / 10)}`;
  }

  const difficulty = (clamped - 1) / 99;
  const length = Math.round(66 + difficulty * 36 + (isBossLevel ? 14 : 0));
  const goalX = length - 5;
  const checkpointX = Math.round(length * 0.48);

  const groundSegments: GroundSegment[] = [];
  const blocks: BlockSpec[] = [];
  const pipes: PipeSpec[] = [];
  const coins: CoinSpec[] = [];
  const monsters: MonsterSpec[] = [];

  let blockId = 1;
  let coinId = 1;
  let monsterId = 1;

  const safeEndStart = isBossLevel ? goalX - 20 : goalX - 10;
  let cursorX = 0;

  while (cursorX < safeEndStart) {
    const segLen =
      cursorX === 0
        ? 14 + Math.floor(rng() * 5)
        : 9 + Math.floor(rng() * (10 - difficulty * 3));
    const segEnd = Math.min(safeEndStart, cursorX + segLen);
    const stepY =
      cursorX === 0 ? 0 : rng() < 0.25 ? (rng() < 0.5 ? 1.0 : 0.0) : 0;

    groundSegments.push({
      x1: cursorX,
      x2: segEnd,
      topY: stepY,
    });

    const span = segEnd - cursorX;
    if (cursorX > 6 && span >= 7) {
      let pipeX: number | null = null;
      if (span >= 10 && rng() < 0.55) {
        pipeX = Math.round(cursorX + span * 0.72);
        const height = 1.5 + Math.floor(rng() * 2) * 0.55;
        pipes.push({
          x: pipeX,
          baseY: stepY,
          height,
          hasChomper: clamped >= 3 && rng() < 0.35 + difficulty * 0.35,
        });
      }

      const clusterX = cursorX + 2.2 + rng() * Math.max(1, span - 6);
      const clusterY = stepY + (rng() < 0.4 ? 4.1 : 3.2);
      const count = 2 + Math.floor(rng() * 3);
      const powerUps: PowerUpType[] = ['mushroom', 'fire', 'star', 'magnet', 'spring'];

      for (let i = 0; i < count; i++) {
        const bx = Math.round(clusterX + i * 1.1);
        if (bx >= segEnd - 1) break;
        // Keep headroom clear above green pipes so player can always jump over them
        if (pipeX !== null && Math.abs(bx - pipeX) < 1.8) continue;
        const isMystery = i === Math.floor(count / 2) || rng() < 0.35;
        const givesPowerUp = isMystery && rng() < 0.5;
        const chosenPower = powerUps[Math.floor(rng() * powerUps.length)];
        blocks.push({
          id: blockId++,
          x: bx,
          y: clusterY,
          kind: isMystery ? 'mystery' : 'brick',
          reward: isMystery ? (givesPowerUp ? chosenPower : 'coin') : 'none',
        });

        if (rng() < 0.65) {
          coins.push({ id: coinId++, x: bx, y: clusterY + 1.3 });
        }
      }

      const numCoins = 2 + Math.floor(rng() * 3);
      for (let c = 0; c < numCoins; c++) {
        coins.push({
          id: coinId++,
          x: cursorX + 1.5 + c * 1.15,
          y: stepY + 1.0,
        });
      }

      // Hell World has extra Mojo Jojo patrol clones on non-boss stages too!
      const monsterBudget =
        1 +
        (rng() < 0.35 + difficulty * 0.5 ? 1 : 0) +
        (clamped >= 50 && rng() < 0.4 ? 1 : 0);

      for (let m = 0; m < monsterBudget; m++) {
        const mx = cursorX + 2.5 + rng() * Math.max(1.5, span - 4);
        let mType: MonsterType = 'goober';
        const roll = rng();

        if (theme.zoneId === 'hell_world' && m === 0 && rng() < 0.28) {
          mType = 'mojo_jojo';
        } else if (clamped >= 15 && roll > 0.72) {
          mType = 'batbot';
        } else if (clamped >= 4 && roll > 0.42) {
          mType = 'spiky';
        }

        const isMiniMojo = mType === 'mojo_jojo';
        const mY = mType === 'batbot' ? stepY + 3.0 + rng() * 1.4 : stepY;
        const baseSpeed =
          (2.2 + difficulty * 2.5) *
          (mType === 'spiky' ? 1.15 : isMiniMojo ? 1.25 : 1.0);
        const hp = isMiniMojo
          ? 3
          : mType === 'spiky'
            ? clamped >= 40
              ? 2
              : 1
            : mType === 'batbot'
              ? clamped >= 60
                ? 2
                : 1
              : 1;

        monsters.push({
          id: monsterId++,
          type: mType,
          x: mx,
          y: mY,
          patrolMinX: cursorX + 0.8,
          patrolMaxX: segEnd - 0.8,
          hp,
          speed: baseSpeed,
          scale: isMiniMojo ? 1.15 : 1,
        });
      }
    }

    if (segEnd < safeEndStart - 2) {
      const gapWidth = 2.6 + rng() * (1.2 + difficulty * 0.8);
      if (gapWidth > 3.6 || rng() < 0.45) {
        blocks.push({
          id: blockId++,
          x: segEnd + gapWidth * 0.5,
          y: stepY + 2.3,
          kind: rng() < 0.5 ? 'mystery' : 'brick',
          reward: rng() < 0.4 ? 'star' : 'coin',
        });
      }
      coins.push({
        id: coinId++,
        x: segEnd + gapWidth * 0.5,
        y: stepY + 3.6,
      });
      cursorX = Math.round((segEnd + gapWidth) * 2) / 2;
    } else {
      cursorX = segEnd;
    }
  }

  // Final safe arena + Castle/Throne approach
  groundSegments.push({
    x1: safeEndStart,
    x2: length + 8,
    topY: 0,
  });

  blocks.push({
    id: blockId++,
    x: safeEndStart + 1.2,
    y: 3.3,
    kind: 'mystery',
    reward: isBossLevel ? 'fire' : 'mushroom',
  });

  if (isBossLevel) {
    blocks.push({
      id: blockId++,
      x: safeEndStart + 4.5,
      y: 3.3,
      kind: 'mystery',
      reward: 'star',
    });
    const bossHp = isDevilStage
      ? 10 + (clamped - 95) * 3
      : 6 + Math.floor(clamped / 10) * 2;
    monsters.push({
      id: monsterId++,
      type: bossType,
      x: goalX - 7,
      y: 0,
      patrolMinX: safeEndStart + 2,
      patrolMaxX: goalX - 2,
      hp: bossHp,
      speed: 3.2 + difficulty * 2.5,
      scale: clamped === 100 ? 2.25 : isDevilStage ? 1.85 : 1.7,
    });
  } else {
    const stairBase = goalX - 6.0;
    for (let s = 0; s < 3; s++) {
      for (let h = 0; h <= s; h++) {
        blocks.push({
          id: blockId++,
          x: stairBase + s * 1.1,
          y: 0.55 + h * 1.05,
          kind: 'solid',
          reward: 'none',
        });
      }
    }
  }

  return {
    levelNumber: clamped,
    theme,
    length,
    checkpointX,
    goalX,
    isBossLevel,
    bossName,
    hasPrincessNpc: clamped >= 1 && clamped <= 15,
    groundSegments,
    blocks,
    pipes,
    coins,
    monsters,
  };
}
