import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { CHARACTER_MAP, PLAYER_CONTROLS } from './characters';
import { generateLevel, LevelSpec } from './levels';
import {
  BuddyRig,
  createBuddyRig,
  createCoinMesh,
  createGoalStructure,
  createMonsterRig,
  createPipeGroup,
  createPowerUpMesh,
  createPrincessBuddyRig,
  MonsterRig,
} from './models';
import { getDialogueForLevel, StoryBeatLine } from './story';
import { saveBestUnlockedLevel, saveHighScore } from './storage';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  DialogueMessage,
  GameStatus,
  HudSnapshot,
  MonsterType,
  PlayerHudState,
  PlayerSlotConfig,
  PowerUpType,
} from './types';

// Reusable scratch math objects (zero-GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

interface SolidCollider {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ground' | 'brick' | 'mystery' | 'solid' | 'pipe';
  reward?: 'coin' | PowerUpType | 'none';
  used?: boolean;
  bumpTimer?: number;
  baseY?: number;
  mesh?: THREE.Mesh;
}

interface ActiveCoin {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  mesh: THREE.Group;
  phase: number;
}

interface ActivePowerUp {
  type: PowerUpType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  collected: boolean;
  mesh: THREE.Group;
}

interface ActiveMonster {
  id: number;
  type: MonsterType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseY: number;
  patrolMinX: number;
  patrolMaxX: number;
  hp: number;
  maxHp: number;
  speed: number;
  scale: number;
  alive: boolean;
  hitFlash: number;
  jumpCooldown: number;
  phase: number;
  rig: MonsterRig;
}

interface Projectile {
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  isFire: boolean;
  mesh: THREE.Mesh;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
}

interface ActivePlayer {
  slot: PlayerSlotConfig;
  x: number;
  y: number;
  zOffset: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsUsed: number;
  attackCooldown: number;
  attackAnimTimer: number;
  invulnTimer: number;
  squashY: number;
  hp: number;
  maxHp: number;
  score: number;
  coins: number;
  activePowerUp: PowerUpType | null;
  powerUpTimer: number;
  alive: boolean;
  respawningTimer: number;
  safeX: number;
  safeY: number;
  rig: BuddyRig;
  prevJumpPressed: boolean;
  prevAttackPressed: boolean;
}

export class BuddyWorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextures;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private worldGroup = new THREE.Group();
  private actorGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private bgGroup = new THREE.Group();

  private status: GameStatus = 'MENU';
  private levelNumber = 1;
  private levelSpec!: LevelSpec;
  private colliders: SolidCollider[] = [];
  private coins: ActiveCoin[] = [];
  private powerUps: ActivePowerUp[] = [];
  private monsters: ActiveMonster[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private players: ActivePlayer[] = [];
  private goalFlagMesh: THREE.Mesh | null = null;
  private princessNpc: { root: THREE.Group; rightArm: THREE.Group } | null = null;

  private slotConfigs: PlayerSlotConfig[] = [
    { playerIndex: 0, characterId: 'buddy', isBot: false },
  ];

  private respawnsUsed = 0;
  private readonly maxRespawns = 5;
  private totalScore = 0;
  private totalCoins = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private levelTime = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private dialogueQueue: StoryBeatLine[] = [];
  private dialogueIndex = 0;
  private dialogueTimer = 0;
  private levelClearTimer = 0;
  private isNewHighScore = false;
  private checkpointReached = false;

  private heldKeys = new Set<string>();
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onHighScoreRecorded?: () => void;

  // Shared particle geometries
  private particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private projGeo = new THREE.SphereGeometry(0.2, 10, 8);

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onHighScoreRecorded?: () => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onHighScoreRecorded = onHighScoreRecorded;

    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(46, aspect, 0.5, 160);
    this.camera.position.set(8, 5.2, 18);

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    // 3-point warm/cool studio lighting
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x78350f, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    this.keyLight.position.set(12, 22, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 55;
    const d = 18;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    this.rimLight.position.set(-10, 8, -14);
    this.scene.add(this.rimLight);

    this.scene.add(this.bgGroup, this.worldGroup, this.actorGroup, this.fxGroup);

    // Build initial Menu preview diorama
    this.loadLevel(1, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.handleResize);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }
    this.heldKeys.add(e.code);

    if (e.code === 'Escape') {
      if (this.status === 'PLAYING') {
        this.pauseGame();
      } else if (this.status === 'PAUSED') {
        this.resumeGame();
      }
    } else if (e.code === 'KeyE' && this.status === 'PLAYING' && this.dialogueQueue.length > 0) {
      this.advanceDialogue();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public previewMenuCharacters(slots: PlayerSlotConfig[]): void {
    this.slotConfigs = slots.map((s) => ({ ...s }));
    if (this.status === 'MENU') {
      this.rebuildPlayers(true);
      this.emitHud();
    }
  }

  public startNewGame(slots: PlayerSlotConfig[], startLevel = 1): void {
    soundEngine.unlock();
    this.slotConfigs = slots.map((s) => ({ ...s }));
    this.respawnsUsed = 0;
    this.totalScore = 0;
    this.totalCoins = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.isNewHighScore = false;
    this.levelNumber = Math.max(1, Math.min(100, startLevel));
    this.status = 'PLAYING';
    this.loadLevel(this.levelNumber, true);
    this.showBanner(
      this.levelSpec.isBossLevel
        ? `LEVEL ${this.levelNumber} — ${this.levelSpec.bossName.toUpperCase()}!`
        : `${this.levelSpec.theme.name.toUpperCase()} · LEVEL ${this.levelNumber}`,
      2.4,
    );
    this.triggerLevelDialogue(this.levelNumber);
    soundEngine.setMusicMode(this.levelSpec.isBossLevel ? 'boss' : 'normal');
    soundEngine.startMusic();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.status !== 'PLAYING') return;
    this.status = 'PAUSED';
    soundEngine.stopMusic();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.status !== 'PAUSED') return;
    this.status = 'PLAYING';
    soundEngine.startMusic();
    this.emitHud();
  }

  public returnToMenu(): void {
    this.status = 'MENU';
    this.dialogueQueue = [];
    soundEngine.stopMusic();
    this.loadLevel(1, true);
    this.emitHud();
  }

  public advanceNextLevel(): void {
    if (this.levelNumber >= 100) {
      this.triggerVictory();
      return;
    }
    this.levelNumber += 1;
    saveBestUnlockedLevel(this.levelNumber);
    this.status = 'PLAYING';
    this.loadLevel(this.levelNumber, false);
    this.showBanner(
      this.levelSpec.isBossLevel
        ? `LEVEL ${this.levelNumber} — ${this.levelSpec.bossName.toUpperCase()}!`
        : `LEVEL ${this.levelNumber} · ${this.levelSpec.theme.name.toUpperCase()}`,
      2.2,
    );
    this.triggerLevelDialogue(this.levelNumber);
    soundEngine.setMusicMode(this.levelSpec.isBossLevel ? 'boss' : 'normal');
    soundEngine.startMusic();
    this.emitHud();
  }

  private triggerLevelDialogue(levelNum: number): void {
    const lines = getDialogueForLevel(levelNum);
    if (lines && lines.length > 0) {
      this.startDialogue(lines);
    } else {
      this.dialogueQueue = [];
      this.dialogueIndex = 0;
      this.dialogueTimer = 0;
    }
  }

  private startDialogue(lines: StoryBeatLine[]): void {
    this.dialogueQueue = lines;
    this.dialogueIndex = 0;
    this.dialogueTimer = 5.2;
    soundEngine.playDialogueBlip(lines[0].speaker);
    this.emitHud();
  }

  public advanceDialogue(): void {
    if (this.dialogueQueue.length === 0) return;
    if (this.dialogueIndex + 1 < this.dialogueQueue.length) {
      this.dialogueIndex += 1;
      this.dialogueTimer = 5.2;
      soundEngine.playDialogueBlip(this.dialogueQueue[this.dialogueIndex].speaker);
    } else {
      this.dialogueQueue = [];
      this.dialogueIndex = 0;
      this.dialogueTimer = 0;
    }
    this.emitHud();
  }

  public dismissDialogue(): void {
    this.dialogueQueue = [];
    this.dialogueIndex = 0;
    this.dialogueTimer = 0;
    this.emitHud();
  }

  private showBanner(text: string, duration = 2.0): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry !== this.particleGeo && m.geometry !== this.projGeo) {
            m.geometry.dispose();
          }
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    }
  }

  private loadLevel(levelNum: number, resetPlayerScores: boolean): void {
    this.levelSpec = generateLevel(levelNum);
    this.checkpointReached = false;
    this.levelTime = 0;
    this.colliders = [];
    this.coins = [];
    this.powerUps = [];
    this.monsters = [];
    this.projectiles = [];
    this.particles = [];
    this.goalFlagMesh = null;
    this.princessNpc = null;

    this.clearGroup(this.worldGroup);
    this.clearGroup(this.bgGroup);
    this.clearGroup(this.fxGroup);

    const { theme } = this.levelSpec;
    this.scene.background = new THREE.Color(theme.skyHex);
    this.scene.fog = new THREE.Fog(theme.fogHex, 24, 72);
    this.hemiLight.color.set(theme.skyHex);
    this.hemiLight.groundColor.set(theme.groundColor);

    // Decorative background hills & clouds
    this.buildBackgroundScenery();

    // Ground segments
    const topMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.topColor),
      map: this.textures.grassTopMap,
      roughness: 0.72,
      metalness: 0.05,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.groundColor),
      map: this.textures.soilMap,
      roughness: 0.88,
      metalness: 0.02,
    });

    for (const seg of this.levelSpec.groundSegments) {
      const width = seg.x2 - seg.x1;
      const cx = (seg.x1 + seg.x2) / 2;
      const topThickness = 0.45;
      const bodyHeight = 5.5;

      const topMesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, topThickness, 3.2),
        topMat.clone(),
      );
      topMesh.position.set(cx, seg.topY - topThickness / 2, 0);
      topMesh.receiveShadow = true;
      topMesh.castShadow = false;
      this.worldGroup.add(topMesh);

      const soilMesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, bodyHeight, 3.0),
        soilMat.clone(),
      );
      soilMesh.position.set(cx, seg.topY - topThickness - bodyHeight / 2, 0);
      soilMesh.receiveShadow = true;
      this.worldGroup.add(soilMesh);

      this.colliders.push({
        id: 10000 + this.colliders.length,
        x: cx,
        y: seg.topY - (topThickness + bodyHeight) / 2,
        w: width,
        h: topThickness + bodyHeight,
        kind: 'ground',
      });
    }

    // Bricks, Mystery ? Blocks, Solid Stair Blocks
    for (const b of this.levelSpec.blocks) {
      const mat = new THREE.MeshStandardMaterial({
        map:
          b.kind === 'mystery'
            ? this.textures.mysteryMap
            : b.kind === 'brick'
              ? this.textures.brickMap
              : this.textures.metalPlateMap,
        color: b.kind === 'solid' ? new THREE.Color(theme.topColor) : 0xffffff,
        roughness: b.kind === 'mystery' ? 0.35 : 0.72,
        metalness: b.kind === 'mystery' ? 0.35 : 0.08,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.05), mat);
      mesh.position.set(b.x, b.y, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);

      this.colliders.push({
        id: b.id,
        x: b.x,
        y: b.y,
        w: 1.0,
        h: 1.0,
        kind: b.kind,
        reward: b.reward,
        used: false,
        bumpTimer: 0,
        baseY: b.y,
        mesh,
      });
    }

    // Pipes + optional Chompers
    for (const p of this.levelSpec.pipes) {
      const pipeGroup = createPipeGroup(p.height, theme.pipeColor);
      pipeGroup.position.set(p.x, p.baseY, 0);
      this.worldGroup.add(pipeGroup);

      this.colliders.push({
        id: 20000 + this.colliders.length,
        x: p.x,
        y: p.baseY + p.height / 2,
        w: 1.24,
        h: p.height,
        kind: 'pipe',
      });

      if (p.hasChomper) {
        const rig = createMonsterRig('chomper', 1, this.textures);
        rig.root.position.set(p.x, p.baseY + p.height - 0.5, 0);
        this.worldGroup.add(rig.root);
        this.monsters.push({
          id: 9000 + this.monsters.length,
          type: 'chomper',
          x: p.x,
          y: p.baseY + p.height - 0.2,
          baseY: p.baseY + p.height - 0.2,
          vx: 0,
          vy: 0,
          patrolMinX: p.x,
          patrolMaxX: p.x,
          hp: 1,
          maxHp: 1,
          speed: 0,
          scale: 1,
          alive: true,
          hitFlash: 0,
          jumpCooldown: 0,
          phase: p.x * 0.7,
          rig,
        });
      }
    }

    // Coins
    for (const c of this.levelSpec.coins) {
      const mesh = createCoinMesh();
      mesh.position.set(c.x, c.y, 0);
      this.worldGroup.add(mesh);
      this.coins.push({
        id: c.id,
        x: c.x,
        y: c.y,
        collected: false,
        mesh,
        phase: c.x * 0.6,
      });
    }

    // Monsters
    for (const m of this.levelSpec.monsters) {
      const rig = createMonsterRig(m.type, m.scale, this.textures);
      rig.root.position.set(m.x, m.y, 0);
      this.worldGroup.add(rig.root);
      this.monsters.push({
        id: m.id,
        type: m.type,
        x: m.x,
        y: m.y,
        baseY: m.y,
        vx: -m.speed,
        vy: 0,
        patrolMinX: m.patrolMinX,
        patrolMaxX: m.patrolMaxX,
        hp: m.hp,
        maxHp: m.hp,
        speed: m.speed,
        scale: m.scale,
        alive: true,
        hitFlash: 0,
        jumpCooldown: 1.5,
        phase: m.x * 0.5,
        rig,
      });
    }

    // Checkpoint Flagpole
    const cpPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8 }),
    );
    cpPole.position.set(this.levelSpec.checkpointX, 1.6, -1.0);
    const cpFlag = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.5, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 }),
    );
    cpFlag.position.set(this.levelSpec.checkpointX + 0.42, 2.8, -1.0);
    this.worldGroup.add(cpPole, cpFlag);

    // Goal Flagpole + Castle
    const goal = createGoalStructure(theme.accentHex, this.levelSpec.isBossLevel);
    goal.group.position.set(this.levelSpec.goalX, 0, 0);
    this.worldGroup.add(goal.group);
    this.goalFlagMesh = goal.flagMesh;

    // Princess Buddy NPC in Princess Castle & Level 1
    if (this.levelSpec.hasPrincessNpc) {
      const npc = createPrincessBuddyRig(this.textures);
      npc.root.position.set(7.4, 0.05, -0.75);
      npc.root.rotation.y = -0.35;
      this.worldGroup.add(npc.root);
      this.princessNpc = npc;
    }

    this.rebuildPlayers(resetPlayerScores);

    // Snap camera immediately on level load
    const leadX = this.players[0]?.x ?? 4;
    this.camera.position.set(leadX + 4, 4.8, 17.5);
    this.camera.lookAt(leadX + 3, 2.8, 0);
  }

  private buildBackgroundScenery(): void {
    const { theme, length } = this.levelSpec;

    // Molten Lava Lake below pits in Downstairs Lava Castle, Hell World & Devil's Sanctum
    if (theme.hasLavaFloor) {
      const lavaMat = new THREE.MeshStandardMaterial({
        color: 0xff4500,
        emissive: theme.zoneId === 'devil_sanctum' ? 0xdc2626 : 0xea580c,
        emissiveIntensity: 1.05,
        roughness: 0.25,
      });
      const lavaMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(length + 60, 26),
        lavaMat,
      );
      lavaMesh.rotation.x = -Math.PI / 2;
      lavaMesh.position.set(length / 2, -4.4, -4);
      this.bgGroup.add(lavaMesh);
    }

    if (theme.zoneId === 'princess_castle') {
      // Royal Castle stone columns, arches & pink/gold banners
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
      const bannerMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.55 });
      for (let x = -4; x < length + 18; x += 9) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 11, 10), stoneMat);
        col.position.set(x, 4.5, -6.5);
        this.bgGroup.add(col);

        const banner = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 0.12), bannerMat);
        banner.position.set(x + 4.5, 6.2, -7.2);
        this.bgGroup.add(banner);
      }
      return;
    }

    if (theme.hasLavaFloor) {
      // Dark Castle Pillars / Hell Spires
      const spireMat = new THREE.MeshStandardMaterial({
        color: theme.zoneId === 'lava_castle' ? 0x27272a : 0x18181b,
        roughness: 0.65,
        metalness: 0.25,
      });
      const torchMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf97316,
        emissiveIntensity: 1.1,
      });
      for (let x = -4; x < length + 20; x += 10) {
        const h = 7 + (Math.abs(x * 13) % 5);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, h, 5), spireMat);
        spire.position.set(x, h / 2 - 2.5, -10 - (Math.abs(x) % 4));
        this.bgGroup.add(spire);

        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10, 1.1), spireMat);
        pillar.position.set(x + 4, 3.5, -6.2);
        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), torchMat);
        flame.position.set(x + 4, 8.9, -6.2);
        this.bgGroup.add(pillar, flame);
      }
      return;
    }

    // Overworld hills & clouds
    const hillMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.topColor).lerp(new THREE.Color(theme.skyHex), 0.35),
      roughness: 0.9,
      metalness: 0.0,
    });
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.0,
    });

    for (let x = -6; x < length + 20; x += 11) {
      const h = 4 + ((Math.abs(x * 17) % 5) + 1) * 1.1;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(5.5, h, 7), hillMat);
      hill.position.set(x, h / 2 - 2.5, -12 - (Math.abs(x) % 5));
      this.bgGroup.add(hill);

      const cloudGroup = new THREE.Group();
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), cloudMat);
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), cloudMat);
      c2.position.set(1.0, -0.15, 0);
      const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), cloudMat);
      c3.position.set(-0.95, -0.2, 0);
      cloudGroup.add(c1, c2, c3);
      cloudGroup.position.set(x + 3, 7.5 + (Math.abs(x * 7) % 3), -14);
      this.bgGroup.add(cloudGroup);
    }
  }

  private rebuildPlayers(resetStats: boolean): void {
    const prevStats = new Map<number, ActivePlayer>();
    if (!resetStats) {
      for (const p of this.players) {
        prevStats.set(p.slot.playerIndex, p);
      }
    }

    this.clearGroup(this.actorGroup);
    this.players = [];

    const count = this.slotConfigs.length;
    this.slotConfigs.forEach((slot, idx) => {
      const charDef = CHARACTER_MAP[slot.characterId];
      const rig = createBuddyRig(charDef, this.textures, this.isSoftwareGl);
      const zSpread = count > 1 ? (idx - (count - 1) / 2) * 0.42 : 0;
      const spawnX = 3.2 + idx * 1.15;
      const spawnY = 0.05;
      rig.root.position.set(spawnX, spawnY, zSpread);
      this.actorGroup.add(rig.root);

      const old = prevStats.get(slot.playerIndex);
      const maxHp = 3 + charDef.maxHpBonus;
      const activePower = old?.activePowerUp && old.activePowerUp !== 'star' ? old.activePowerUp : null;

      this.players.push({
        slot,
        x: spawnX,
        y: spawnY,
        zOffset: zSpread,
        vx: 0,
        vy: 0,
        facing: 1,
        grounded: true,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        jumpsUsed: 0,
        attackCooldown: 0,
        attackAnimTimer: 0,
        invulnTimer: 1.0,
        squashY: 1,
        hp: resetStats ? maxHp : Math.max(1, old?.hp ?? maxHp),
        maxHp,
        score: resetStats ? 0 : old?.score ?? 0,
        coins: resetStats ? 0 : old?.coins ?? 0,
        activePowerUp: resetStats ? null : activePower,
        powerUpTimer: resetStats ? 0 : old?.powerUpTimer ?? 0,
        alive: true,
        respawningTimer: 0,
        safeX: spawnX,
        safeY: 0.5,
        rig,
        prevJumpPressed: false,
        prevAttackPressed: false,
      });
    });
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    if (this.status === 'MENU') {
      const t = this.clock.elapsedTime;
      // Gentle living diorama camera pan
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        6.5 + Math.sin(t * 0.35) * 3.0,
        2.5,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        4.2 + Math.cos(t * 0.4) * 0.4,
        2.5,
        dt,
      );
      this.camera.position.z = 14.5;
      this.camera.lookAt(5.5, 2.0, 0);

      // Idle bounce on preview Buddies
      this.players.forEach((p, idx) => {
        p.rig.root.position.y = Math.abs(Math.sin(t * 3.2 + idx)) * 0.22;
        p.rig.root.rotation.y = Math.sin(t * 0.9 + idx) * 0.35;
        p.rig.leftArm.rotation.z = Math.sin(t * 4 + idx) * 0.25 + 0.15;
        p.rig.rightArm.rotation.z = -Math.sin(t * 4 + idx) * 0.25 - 0.15;
      });
      this.animateCoinsAndBlocks(dt, t);
      return;
    }

    if (this.status === 'LEVEL_CLEAR') {
      this.levelClearTimer -= dt;
      this.updateParticles(dt);
      if (this.levelClearTimer <= 0) {
        this.advanceNextLevel();
      }
      return;
    }

    if (this.status !== 'PLAYING') {
      this.updateParticles(dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    this.levelTime += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    if (this.dialogueQueue.length > 0 && this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueTimer <= 0) {
        this.advanceDialogue();
      }
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    const t = this.clock.elapsedTime;
    this.animateCoinsAndBlocks(dt, t);
    this.updatePlayers(dt);
    this.updatePowerUps(dt);
    this.updateMonsters(dt, t);
    this.updateProjectiles(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);

    // Starman music check
    const anyStar = this.players.some((p) => p.activePowerUp === 'star');
    soundEngine.setMusicMode(
      anyStar ? 'star' : this.levelSpec.isBossLevel ? 'boss' : 'normal',
    );

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private animateCoinsAndBlocks(dt: number, t: number): void {
    for (const c of this.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y = t * 3.4 + c.phase;
      c.mesh.position.y = c.y + Math.sin(t * 4 + c.phase) * 0.12;
    }

    for (const col of this.colliders) {
      if (col.bumpTimer && col.bumpTimer > 0 && col.mesh && col.baseY !== undefined) {
        col.bumpTimer = Math.max(0, col.bumpTimer - dt);
        const p = 1 - col.bumpTimer / 0.18;
        col.mesh.position.y = col.baseY + Math.sin(p * Math.PI) * 0.35;
      }
    }

    if (this.goalFlagMesh) {
      this.goalFlagMesh.rotation.y = Math.sin(t * 5) * 0.25;
    }

    if (this.princessNpc) {
      this.princessNpc.rightArm.rotation.z = -1.6 + Math.sin(t * 7) * 0.35;
      this.princessNpc.root.position.y = 0.05 + Math.abs(Math.sin(t * 2.5)) * 0.08;
    }
  }

  private isKeyGroupHeld(codes: string[]): boolean {
    for (const code of codes) {
      if (this.heldKeys.has(code)) return true;
    }
    return false;
  }

  private getAiInput(p: ActivePlayer): {
    left: boolean;
    right: boolean;
    jump: boolean;
    down: boolean;
    attack: boolean;
  } {
    const leader = this.players.find((o) => !o.slot.isBot && o.alive) ?? this.players[0];
    const targetX = leader && leader !== p ? leader.x - 1.5 - p.slot.playerIndex * 0.6 : this.levelSpec.goalX;

    let left = false;
    let right = false;
    let jump = false;
    let attack = false;

    const dx = targetX - p.x;
    if (dx > 0.7) right = true;
    else if (dx < -1.1) left = true;
    else if (leader === p) right = true;

    // Jump if obstacle or pit ahead
    const lookX = p.x + p.facing * 1.4;
    const hasGroundAhead = this.colliders.some(
      (c) => c.kind === 'ground' && lookX >= c.x - c.w / 2 && lookX <= c.x + c.w / 2,
    );
    const hasPipeAhead = this.colliders.some(
      (c) =>
        (c.kind === 'pipe' || c.kind === 'solid') &&
        Math.abs(c.x - lookX) < 1.1 &&
        c.y + c.h / 2 > p.y + 0.2,
    );
    if ((!hasGroundAhead || hasPipeAhead) && p.grounded) {
      jump = true;
    }

    // Attack or stomp nearby monster
    const nearMonster = this.monsters.find(
      (m) => m.alive && Math.abs(m.x - p.x) < 2.2 && Math.abs(m.y - p.y) < 1.8,
    );
    if (nearMonster) {
      if (nearMonster.x > p.x) {
        right = true;
        left = false;
      } else {
        left = true;
        right = false;
      }
      attack = true;
      if (p.grounded && Math.abs(nearMonster.x - p.x) < 1.6) {
        jump = true;
      }
    }

    return { left, right, jump, down: false, attack };
  }

  private updatePlayers(dt: number): void {
    const gravity = -27;
    const isSolo = this.slotConfigs.length === 1;

    for (const p of this.players) {
      const charDef = CHARACTER_MAP[p.slot.characterId];
      if (!p.alive) {
        if (p.respawningTimer > 0) {
          p.respawningTimer -= dt;
          if (p.respawningTimer <= 0) {
            this.finishPlayerRespawn(p);
          }
        }
        continue;
      }

      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
      if (p.attackAnimTimer > 0) p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);

      if (p.activePowerUp && p.powerUpTimer > 0) {
        p.powerUpTimer -= dt;
        if (p.powerUpTimer <= 0) {
          p.activePowerUp = null;
          p.powerUpTimer = 0;
        }
      }

      const controls = PLAYER_CONTROLS[p.slot.playerIndex] ?? PLAYER_CONTROLS[0];
      const input = p.slot.isBot
        ? this.getAiInput(p)
        : {
            left: this.isKeyGroupHeld(controls.left) || (isSolo && this.heldKeys.has('KeyA')),
            right: this.isKeyGroupHeld(controls.right) || (isSolo && this.heldKeys.has('KeyD')),
            jump: this.isKeyGroupHeld(controls.jump) || (isSolo && this.heldKeys.has('KeyW')),
            down: this.isKeyGroupHeld(controls.down) || (isSolo && this.heldKeys.has('KeyS')),
            attack: this.isKeyGroupHeld(controls.attack),
          };

      const jumpJustPressed = input.jump && !p.prevJumpPressed;
      const attackJustPressed = input.attack && !p.prevAttackPressed;
      p.prevJumpPressed = input.jump;
      p.prevAttackPressed = input.attack;

      if (jumpJustPressed) {
        p.jumpBufferTimer = 0.14;
      } else if (p.jumpBufferTimer > 0) {
        p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
      }

      if (p.grounded) {
        p.coyoteTimer = 0.14;
        p.jumpsUsed = 0;
      } else if (p.coyoteTimer > 0) {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      // Horizontal velocity
      const starBoost = p.activePowerUp === 'star' ? 1.25 : 1.0;
      const maxSpeed = 8.8 * charDef.speedMul * starBoost;
      const accel = p.grounded ? 46 : 32;
      if (input.left && !input.right) {
        p.vx = Math.max(-maxSpeed, p.vx - accel * dt);
        p.facing = -1;
      } else if (input.right && !input.left) {
        p.vx = Math.min(maxSpeed, p.vx + accel * dt);
        p.facing = 1;
      } else {
        const friction = p.grounded ? 36 : 10;
        if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * friction * dt;
      }

      // Jump / Double jump
      const springBonus = p.activePowerUp === 'spring' ? 1.22 : 1.0;
      const jumpVel = 15.2 * charDef.jumpMul * springBonus;
      const canDoubleJump = charDef.doubleJump || p.activePowerUp === 'spring';

      if (p.jumpBufferTimer > 0) {
        if (p.coyoteTimer > 0) {
          p.vy = jumpVel;
          p.grounded = false;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.jumpsUsed = 1;
          p.squashY = 1.26;
          soundEngine.playJump();
          this.spawnDust(p.x, p.y, 5, 0xfef3c7);
        } else if (canDoubleJump && p.jumpsUsed < 2) {
          p.vy = jumpVel * 0.92;
          p.jumpsUsed = 2;
          p.jumpBufferTimer = 0;
          p.squashY = 1.24;
          soundEngine.playDoubleJump();
          this.spawnDust(p.x, p.y, 7, 0x38bdf8);
        }
      }

      // Variable jump cut + crouch fast-fall
      if (!input.jump && p.vy > 4.5) {
        p.vy *= 0.9;
      }
      if (input.down && !p.grounded) {
        p.vy -= 42 * dt;
      }

      // Kick / Attack
      if (attackJustPressed && p.attackCooldown <= 0) {
        this.performPlayerAttack(p);
      }

      // Integrate gravity
      const gravScale = charDef.id === 'astro_buddy' ? 0.84 : 1.0;
      p.vy = Math.max(-24, p.vy + gravity * gravScale * dt);

      // Horizontal move & collide
      p.x += p.vx * dt;
      if (p.x < 0.6) {
        p.x = 0.6;
        p.vx = 0;
      }
      if (p.x > this.levelSpec.length + 3) {
        p.x = this.levelSpec.length + 3;
      }
      this.resolveHorizontalCollisions(p);

      // Vertical move & collide
      const prevY = p.y;
      p.y += p.vy * dt;
      p.grounded = false;
      this.resolveVerticalCollisions(p, prevY);

      // Update checkpoint & safe respawn spot
      if (!this.checkpointReached && p.x >= this.levelSpec.checkpointX) {
        this.checkpointReached = true;
        this.showBanner('CHECKPOINT REACHED!', 1.6);
        soundEngine.playCoin();
      }
      if (p.grounded && p.y >= -0.1) {
        p.safeX = p.x;
        p.safeY = p.y + 0.5;
      }

      // Pit fall death
      if (p.y < -6.5) {
        this.handlePlayerDeath(p);
        continue;
      }

      // Coin collection & magnet pull
      const magnetRadius =
        (p.activePowerUp === 'magnet' ? 5.8 : 0) + charDef.coinMagnetRadius;
      for (const c of this.coins) {
        if (c.collected) continue;
        const dx = p.x - c.x;
        const dy = p.y + 0.7 - c.y;
        const dist = Math.hypot(dx, dy);
        if (magnetRadius > 0 && dist < magnetRadius && dist > 0.1) {
          c.x += (dx / dist) * 11 * dt;
          c.y += (dy / dist) * 11 * dt;
          c.mesh.position.set(c.x, c.y, 0);
        }
        if (dist < 0.95) {
          c.collected = true;
          c.mesh.visible = false;
          p.coins += 1;
          p.score += 100;
          this.totalCoins += 1;
          this.totalScore += 100;
          soundEngine.playCoin();
          this.spawnDust(c.x, c.y, 6, 0xfacc15);
        }
      }

      // Check Goal Flagpole
      if (Math.abs(p.x - this.levelSpec.goalX) < 1.15 && p.y < 7.2) {
        const bossAlive =
          this.levelSpec.isBossLevel &&
          this.monsters.some(
            (m) =>
              m.alive &&
              (m.type === 'boss' ||
                m.type === 'devil' ||
                (m.type === 'mojo_jojo' && m.scale >= 1.5)),
          );
        if (bossAlive) {
          p.x = this.levelSpec.goalX - 1.5;
          p.vx = -6;
          this.showBanner('DEFEAT THE BOSS TO CLEAR THIS LEVEL!', 1.8);
          soundEngine.playBossRoar();
        } else {
          this.handleLevelClear(p);
          return;
        }
      }

      // Visual rig & squash-stretch animation
      this.animatePlayerRig(p, dt);
    }
  }

  private resolveHorizontalCollisions(p: ActivePlayer): void {
    const halfW = p.activePowerUp === 'mushroom' ? 0.44 : 0.36;
    const height = p.activePowerUp === 'mushroom' ? 1.75 : 1.45;
    for (const col of this.colliders) {
      if (
        p.x + halfW > col.x - col.w / 2 &&
        p.x - halfW < col.x + col.w / 2 &&
        p.y + height > col.y - col.h / 2 + 0.08 &&
        p.y < col.y + col.h / 2 - 0.08
      ) {
        if (p.vx > 0) {
          p.x = col.x - col.w / 2 - halfW;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = col.x + col.w / 2 + halfW;
          p.vx = 0;
        }
      }
    }
  }

  private resolveVerticalCollisions(p: ActivePlayer, prevY: number): void {
    const halfW = p.activePowerUp === 'mushroom' ? 0.4 : 0.32;
    const height = p.activePowerUp === 'mushroom' ? 1.75 : 1.45;

    for (const col of this.colliders) {
      if (
        p.x + halfW > col.x - col.w / 2 &&
        p.x - halfW < col.x + col.w / 2
      ) {
        const colTop = col.y + col.h / 2;
        const colBot = col.y - col.h / 2;

        // Landing on top
        if (p.vy <= 0 && prevY >= colTop - 0.18 && p.y <= colTop) {
          p.y = colTop;
          if (p.vy < -10) p.squashY = 0.78;
          p.vy = 0;
          p.grounded = true;
        }
        // Headbutt from below
        else if (
          p.vy > 0 &&
          prevY + height <= colBot + 0.25 &&
          p.y + height >= colBot
        ) {
          p.y = colBot - height;
          p.vy = -2.5;
          this.onBlockHeadbutt(col, p);
        }
      }
    }
  }

  private onBlockHeadbutt(col: SolidCollider, p: ActivePlayer): void {
    if (col.kind === 'ground' || col.kind === 'pipe' || col.kind === 'solid') return;
    col.bumpTimer = 0.18;

    if (col.kind === 'mystery' && !col.used) {
      col.used = true;
      if (col.mesh) {
        const mat = col.mesh.material as THREE.MeshStandardMaterial;
        mat.map = this.textures.usedBlockMap;
        mat.needsUpdate = true;
      }
      if (col.reward && col.reward !== 'none' && col.reward !== 'coin') {
        this.spawnPowerUp(col.reward, col.x, col.y + 1.0);
        soundEngine.playPowerUp();
      } else {
        p.coins += 1;
        p.score += 150;
        this.totalCoins += 1;
        this.totalScore += 150;
        soundEngine.playCoin();
        this.spawnDust(col.x, col.y + 1.0, 8, 0xfacc15);
      }
    } else if (col.kind === 'brick') {
      soundEngine.playBlockHit();
      this.spawnDust(col.x, col.y + 0.5, 5, 0xd97706);
    }
  }

  private spawnPowerUp(type: PowerUpType, x: number, y: number): void {
    const mesh = createPowerUpMesh(type);
    mesh.position.set(x, y, 0);
    this.worldGroup.add(mesh);
    this.powerUps.push({
      type,
      x,
      y,
      vx: 2.2,
      vy: 5.5,
      collected: false,
      mesh,
    });
  }

  private updatePowerUps(dt: number): void {
    for (const pu of this.powerUps) {
      if (pu.collected) continue;
      pu.vy -= 22 * dt;
      pu.x += pu.vx * dt;
      pu.y += pu.vy * dt;

      // Ground bounce
      for (const col of this.colliders) {
        const colTop = col.y + col.h / 2;
        if (
          pu.x > col.x - col.w / 2 &&
          pu.x < col.x + col.w / 2 &&
          pu.vy < 0 &&
          pu.y <= colTop &&
          pu.y >= colTop - 0.6
        ) {
          pu.y = colTop;
          pu.vy = pu.type === 'star' ? 7.5 : 0;
        }
      }

      pu.mesh.position.set(pu.x, pu.y, 0);
      pu.mesh.rotation.y += dt * 3.5;

      if (pu.y < -8) {
        pu.collected = true;
        pu.mesh.visible = false;
        continue;
      }

      for (const p of this.players) {
        if (!p.alive) continue;
        if (Math.hypot(p.x - pu.x, p.y + 0.7 - pu.y) < 1.05) {
          pu.collected = true;
          pu.mesh.visible = false;
          this.applyPowerUp(p, pu.type);
          break;
        }
      }
    }
  }

  private applyPowerUp(p: ActivePlayer, type: PowerUpType): void {
    soundEngine.playPowerUp();
    p.score += 300;
    this.totalScore += 300;

    if (type === 'mushroom') {
      p.hp = Math.min(p.maxHp + 1, p.hp + 1);
      p.activePowerUp = 'mushroom';
      p.powerUpTimer = 18;
      this.showBanner('SUPER MUSHROOM! +1 HP & MEGA SIZE', 1.4);
    } else if (type === 'fire') {
      p.activePowerUp = 'fire';
      p.powerUpTimer = 20;
      this.showBanner('FIRE FLOWER! PRESS SPACE TO SHOOT', 1.4);
    } else if (type === 'star') {
      p.activePowerUp = 'star';
      p.powerUpTimer = 10;
      this.showBanner('RAINBOW STAR! INVINCIBLE!', 1.4);
    } else if (type === 'magnet') {
      p.activePowerUp = 'magnet';
      p.powerUpTimer = 14;
      this.showBanner('COIN MAGNET ACTIVE!', 1.4);
    } else if (type === 'spring') {
      p.activePowerUp = 'spring';
      p.powerUpTimer = 16;
      this.showBanner('SPRING BOOTS! DOUBLE JUMP BOOST', 1.4);
    }
    this.spawnDust(p.x, p.y + 0.8, 12, 0x38bdf8);
  }

  private performPlayerAttack(p: ActivePlayer): void {
    const charDef = CHARACTER_MAP[p.slot.characterId];
    p.attackCooldown = 0.28;
    p.attackAnimTimer = 0.22;
    p.squashY = 0.85;
    soundEngine.playKick();

    // Fireball / Dragon breath projectile
    if (p.activePowerUp === 'fire' || charDef.fireBreathOnKick) {
      soundEngine.playFireball();
      const mesh = new THREE.Mesh(
        this.projGeo,
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 0.9,
        }),
      );
      mesh.position.set(p.x + p.facing * 0.65, p.y + 0.85, 0);
      this.fxGroup.add(mesh);
      this.projectiles.push({
        fromPlayer: true,
        x: mesh.position.x,
        y: mesh.position.y,
        vx: p.facing * 14,
        vy: 3.5,
        life: p.activePowerUp === 'fire' ? 1.8 : 0.65,
        isFire: true,
        mesh,
      });
    }

    // Melee Kick-the-Buddy Smack hitbox
    const reach = charDef.id === 'viking_buddy' ? 2.1 : 1.65;
    const hitX = p.x + p.facing * (reach * 0.6);
    this.spawnDust(hitX, p.y + 0.75, 5, 0xfbbf24);

    for (const m of this.monsters) {
      if (!m.alive) continue;
      const dist = Math.hypot(m.x - hitX, m.y + 0.5 * m.scale - (p.y + 0.75));
      if (dist < reach * 0.75 + 0.45 * m.scale) {
        const dmg = charDef.attackMul >= 1.35 ? 2 : 1;
        this.damageMonster(m, p, dmg, p.facing * 8);
      }
    }
  }

  private isMajorBoss(m: ActiveMonster): boolean {
    return (
      m.type === 'boss' ||
      m.type === 'devil' ||
      (m.type === 'mojo_jojo' && m.scale >= 1.5)
    );
  }

  private damageMonster(
    m: ActiveMonster,
    attacker: ActivePlayer,
    dmg: number,
    knockVx: number,
  ): void {
    m.hp -= dmg;
    m.hitFlash = 0.16;
    m.vx = knockVx;
    m.vy = Math.max(m.vy, 4.5);

    const major = this.isMajorBoss(m);
    this.hitstopTimer = major ? 0.055 : 0.032;
    this.shakeIntensity = Math.min(0.45, this.shakeIntensity + (major ? 0.28 : 0.14));

    if (m.hp <= 0) {
      m.alive = false;
      m.rig.root.visible = false;
      this.comboCount += 1;
      this.comboTimer = 2.6;
      const pts = (major ? 2500 : m.type === 'mojo_jojo' ? 600 : 250) * Math.min(this.comboCount, 5);
      attacker.score += pts;
      this.totalScore += pts;
      this.spawnDust(m.x, m.y + 0.6, major ? 28 : 12, 0xf43f5e);

      if (major) {
        soundEngine.playBossDefeat();
        this.showBanner(`${this.levelSpec.bossName.toUpperCase()} DEFEATED! REACH THE FLAG!`, 2.4);
        if (m.type === 'mojo_jojo') {
          this.startDialogue([
            {
              speaker: 'mojo_jojo',
              speakerName: 'Mojo Jojo',
              text: 'NOOO! Curses upon you, Buddy! Even if you defeat Mojo Jojo, The Devil still waits!',
            },
          ]);
        } else if (m.type === 'devil') {
          this.startDialogue([
            {
              speaker: 'devil',
              speakerName: 'The Devil',
              text: this.levelNumber === 100
                ? 'IMPOSSIBLE!! MY HELLISH REIGN IS SHATTERED! TOUCH THE FLAG TO SAVE THE WORLD!'
                : 'GRAHHH! RETREATING DEEPER INTO MY SANCTUM!',
            },
          ]);
        }
      } else {
        soundEngine.playStomp(this.comboCount);
      }
    } else {
      soundEngine.playStomp(1);
      this.spawnDust(m.x, m.y + 0.6, 7, 0xfbbf24);
    }
  }

  private updateMonsters(dt: number, t: number): void {
    for (const m of this.monsters) {
      if (!m.alive) continue;

      if (m.hitFlash > 0) {
        m.hitFlash = Math.max(0, m.hitFlash - dt);
        for (const mat of m.rig.hitFlashMaterials) {
          mat.emissive.setHex(m.hitFlash > 0 ? 0xffffff : 0x000000);
          mat.emissiveIntensity = m.hitFlash > 0 ? 0.75 : 0;
        }
      }

      if (m.type === 'chomper') {
        const cycle = Math.sin(t * 2.1 + m.phase);
        m.y = m.baseY + Math.max(-0.85, cycle * 0.95);
        m.rig.root.position.set(m.x, m.y, 0);
        m.rig.bodyGroup.rotation.y = Math.sin(t * 4) * 0.3;
      } else if (m.type === 'batbot') {
        m.x += m.vx * dt;
        if (m.x <= m.patrolMinX) m.vx = Math.abs(m.speed);
        if (m.x >= m.patrolMaxX) m.vx = -Math.abs(m.speed);
        m.y = m.baseY + Math.sin(t * 3.5 + m.phase) * 0.65;
        m.rig.root.position.set(m.x, m.y, 0);
        m.rig.leftLimb.rotation.z = Math.sin(t * 14) * 0.6;
        m.rig.rightLimb.rotation.z = -Math.sin(t * 14) * 0.6;
        m.rig.bodyGroup.rotation.y = m.vx >= 0 ? Math.PI * 0.35 : -Math.PI * 0.35;
      } else {
        m.vy -= 26 * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;

        if (m.x <= m.patrolMinX) {
          m.x = m.patrolMinX;
          m.vx = Math.abs(m.speed);
        } else if (m.x >= m.patrolMaxX) {
          m.x = m.patrolMaxX;
          m.vx = -Math.abs(m.speed);
        }

        if (m.y <= m.baseY) {
          m.y = m.baseY;
          m.vy = 0;
        }

        if (this.isMajorBoss(m) || m.type === 'mojo_jojo') {
          m.jumpCooldown -= dt;
          const jumpInterval = m.type === 'devil' ? 1.85 : m.type === 'mojo_jojo' ? 2.1 : 2.6;
          if (m.jumpCooldown <= 0 && m.y <= m.baseY + 0.05) {
            m.vy = m.type === 'devil' ? 11.8 : 10.2;
            m.jumpCooldown = jumpInterval;
            if (this.isMajorBoss(m)) {
              soundEngine.playBossRoar();
            }
            const target = this.players.find((pl) => pl.alive);
            if (target && Math.abs(target.x - m.x) < 18) {
              const dir = target.x >= m.x ? 1 : -1;
              const orbColor = m.type === 'mojo_jojo' ? 0xa855f7 : 0xe11d48;
              const mesh = new THREE.Mesh(
                this.projGeo,
                new THREE.MeshStandardMaterial({
                  color: orbColor,
                  emissive: orbColor,
                  emissiveIntensity: 0.95,
                }),
              );
              mesh.position.set(m.x + dir * 0.9, m.y + 1.2, 0);
              this.fxGroup.add(mesh);
              this.projectiles.push({
                fromPlayer: false,
                x: mesh.position.x,
                y: mesh.position.y,
                vx: dir * (m.type === 'devil' ? 9.2 : 7.8),
                vy: 1.5,
                life: 2.5,
                isFire: false,
                mesh,
              });
            }
          }
          m.rig.leftLimb.rotation.x = Math.sin(t * 6) * 0.6;
          m.rig.rightLimb.rotation.x = -Math.sin(t * 6) * 0.6;
        } else {
          m.rig.leftLimb.position.z = Math.sin(t * 10) * 0.1;
          m.rig.rightLimb.position.z = -Math.sin(t * 10) * 0.1;
        }

        m.rig.root.position.set(m.x, m.y, 0);
        m.rig.bodyGroup.rotation.y = m.vx >= 0 ? Math.PI * 0.3 : -Math.PI * 0.3;
      }

      // Check player collisions (Stomp vs Hurt)
      for (const p of this.players) {
        if (!p.alive) continue;
        const mRadius = 0.55 * m.scale;
        const mTop = m.y + (this.isMajorBoss(m) ? 1.85 * m.scale : 0.95);
        const dx = Math.abs(p.x - m.x);
        const dyCenter = p.y + 0.65 - (m.y + 0.5 * m.scale);

        if (dx < mRadius + 0.38 && Math.abs(dyCenter) < 0.72 * m.scale + 0.4) {
          if (p.activePowerUp === 'star') {
            this.damageMonster(m, p, 99, p.facing * 10);
            continue;
          }

          const isStomping = p.vy < -1.0 && p.y >= mTop - 0.65;
          if (isStomping && m.type !== 'chomper') {
            p.vy = 11.2;
            p.jumpsUsed = 1;
            p.squashY = 0.76;
            this.damageMonster(m, p, 1, 0);
          } else if (p.invulnTimer <= 0) {
            this.hurtPlayer(p, m.x);
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.isFire) {
        pr.vy -= 22 * dt;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Bounce fireballs on ground
      if (pr.isFire) {
        for (const col of this.colliders) {
          const top = col.y + col.h / 2;
          if (
            pr.x > col.x - col.w / 2 &&
            pr.x < col.x + col.w / 2 &&
            pr.vy < 0 &&
            pr.y <= top + 0.2 &&
            pr.y >= top - 0.5
          ) {
            pr.y = top + 0.2;
            pr.vy = 6.5;
          }
        }
      }

      pr.mesh.position.set(pr.x, pr.y, 0);

      let hit = false;
      if (pr.fromPlayer) {
        for (const m of this.monsters) {
          if (!m.alive) continue;
          if (Math.hypot(pr.x - m.x, pr.y - (m.y + 0.6 * m.scale)) < 0.75 * m.scale) {
            const owner = this.players[0];
            this.damageMonster(m, owner, 1, Math.sign(pr.vx) * 6);
            hit = true;
            break;
          }
        }
      } else {
        for (const p of this.players) {
          if (!p.alive || p.invulnTimer > 0) continue;
          if (Math.hypot(pr.x - p.x, pr.y - (p.y + 0.7)) < 0.75) {
            if (p.activePowerUp !== 'star') {
              this.hurtPlayer(p, pr.x);
            }
            hit = true;
            break;
          }
        }
      }

      if (hit || pr.life <= 0 || pr.y < -6) {
        this.fxGroup.remove(pr.mesh);
        (pr.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private hurtPlayer(p: ActivePlayer, sourceX: number): void {
    p.hp -= 1;
    p.invulnTimer = 1.6;
    p.vy = 7.5;
    p.vx = (p.x >= sourceX ? 1 : -1) * 6.5;
    p.squashY = 0.72;
    this.shakeIntensity = Math.min(0.45, this.shakeIntensity + 0.25);
    soundEngine.playHurt();
    this.spawnDust(p.x, p.y + 0.7, 10, 0xef4444);

    if (p.hp <= 0) {
      this.handlePlayerDeath(p);
    }
  }

  private handlePlayerDeath(p: ActivePlayer): void {
    p.alive = false;
    p.rig.root.visible = false;
    this.spawnDust(p.x, Math.max(0, p.y + 0.6), 16, 0xf97316);

    // Check 5-Respawn Rule:
    // "if you die you will get a respawn if you get 5 respawns total game over and restart the game"
    if (this.respawnsUsed < this.maxRespawns) {
      this.respawnsUsed += 1;
      p.respawningTimer = 0.85;
      const left = this.maxRespawns - this.respawnsUsed;
      this.showBanner(
        left === 0
          ? `RESPAWN ${this.respawnsUsed}/5 — FINAL LIFE! NO RESPAWNS LEFT!`
          : `RESPAWN ${this.respawnsUsed}/5 · ${left} LEFT`,
        2.0,
      );
      soundEngine.playRespawn();
      this.emitHud();
    } else {
      // 5 respawns already used -> Game Over!
      this.triggerGameOver();
    }
  }

  private finishPlayerRespawn(p: ActivePlayer): void {
    const livingBuddy = this.players.find((o) => o.alive);
    const respawnX = livingBuddy
      ? livingBuddy.x
      : this.checkpointReached
        ? Math.max(this.levelSpec.checkpointX, p.safeX)
        : p.safeX;

    // Ensure respawnX sits above a valid ground segment
    const validSeg =
      this.levelSpec.groundSegments.find(
        (s) => respawnX >= s.x1 + 0.5 && respawnX <= s.x2 - 0.5,
      ) ?? this.levelSpec.groundSegments[0];

    p.x = THREE.MathUtils.clamp(respawnX, validSeg.x1 + 1, validSeg.x2 - 1);
    p.y = validSeg.topY + 2.4;
    p.vx = 0;
    p.vy = 0;
    p.hp = p.maxHp;
    p.alive = true;
    p.invulnTimer = 2.4;
    p.rig.root.visible = true;
    this.spawnDust(p.x, p.y, 12, 0x38bdf8);
    this.emitHud();
  }

  private handleLevelClear(p: ActivePlayer): void {
    const clearBonus = 1000 + this.levelNumber * 50;
    p.score += clearBonus;
    this.totalScore += clearBonus;
    this.spawnDust(this.levelSpec.goalX, 3.5, 24, 0xfacc15);

    if (this.levelNumber >= 100) {
      this.triggerVictory();
      return;
    }

    this.status = 'LEVEL_CLEAR';
    this.levelClearTimer = 1.75;
    this.showBanner(`LEVEL ${this.levelNumber} CLEAR! +${clearBonus} PTS`, 1.75);
    soundEngine.playLevelClear();
    saveBestUnlockedLevel(this.levelNumber + 1);
    this.emitHud();
  }

  private recordRunHighScore(wonGame: boolean): void {
    const leadChar = CHARACTER_MAP[this.slotConfigs[0]?.characterId ?? 'buddy'];
    const { isNewBest } = saveHighScore({
      score: this.totalScore,
      levelReached: this.levelNumber,
      characterId: leadChar.id,
      characterName: leadChar.name,
      playerCount: this.slotConfigs.length,
      wonGame,
    });
    this.isNewHighScore = isNewBest;
    this.onHighScoreRecorded?.();
  }

  private triggerGameOver(): void {
    this.status = 'GAME_OVER';
    soundEngine.stopMusic();
    soundEngine.playGameOver();
    this.recordRunHighScore(false);
    this.emitHud();
  }

  private triggerVictory(): void {
    this.status = 'VICTORY';
    soundEngine.stopMusic();
    soundEngine.playVictory();
    this.recordRunHighScore(true);
    this.emitHud();
  }

  private animatePlayerRig(p: ActivePlayer, dt: number): void {
    const scaleMul = p.activePowerUp === 'mushroom' ? 1.25 : 1.0;
    p.squashY = THREE.MathUtils.damp(p.squashY, 1.0, 14, dt);
    const invSquash = 1 / Math.sqrt(Math.max(0.5, p.squashY));

    p.rig.root.position.set(p.x, p.y, p.zOffset);
    p.rig.bodyPivot.scale.set(
      scaleMul * invSquash,
      scaleMul * p.squashY,
      scaleMul * invSquash,
    );

    // Facing rotation toward camera-right or camera-left
    const targetRotY = p.facing === 1 ? Math.PI * 0.42 : -Math.PI * 0.42;
    p.rig.bodyPivot.rotation.y = THREE.MathUtils.damp(
      p.rig.bodyPivot.rotation.y,
      targetRotY,
      16,
      dt,
    );

    // Invulnerability blink
    if (p.invulnTimer > 0) {
      p.rig.bodyPivot.visible = Math.floor(p.invulnTimer * 18) % 2 === 0;
    } else {
      p.rig.bodyPivot.visible = true;
    }

    // Starman rainbow tint
    if (p.activePowerUp === 'star') {
      const hue = (this.clock.elapsedTime * 2.5) % 1;
      p.rig.materialsToTint.forEach((m) => {
        m.emissive.setHSL(hue, 0.9, 0.45);
        m.emissiveIntensity = 0.55;
      });
    } else {
      p.rig.materialsToTint.forEach((m) => {
        m.emissiveIntensity = 0;
      });
    }

    // Limb run / jump / kick kinematics
    const speedRatio = Math.min(1, Math.abs(p.vx) / 7);
    const walkPhase = this.clock.elapsedTime * 15;
    if (p.attackAnimTimer > 0) {
      p.rig.rightArm.rotation.x = -1.6;
      p.rig.rightLeg.rotation.x = -1.1;
      p.rig.leftArm.rotation.x = 0.6;
    } else if (!p.grounded) {
      p.rig.leftLeg.rotation.x = 0.55;
      p.rig.rightLeg.rotation.x = -0.45;
      p.rig.leftArm.rotation.z = 0.7;
      p.rig.rightArm.rotation.z = -0.7;
      p.rig.leftArm.rotation.x = 0;
      p.rig.rightArm.rotation.x = 0;
    } else if (speedRatio > 0.08) {
      p.rig.leftLeg.rotation.x = Math.sin(walkPhase) * 0.85 * speedRatio;
      p.rig.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.85 * speedRatio;
      p.rig.leftArm.rotation.x = -Math.sin(walkPhase) * 0.7 * speedRatio;
      p.rig.rightArm.rotation.x = Math.sin(walkPhase) * 0.7 * speedRatio;
      p.rig.leftArm.rotation.z = 0.15;
      p.rig.rightArm.rotation.z = -0.15;
    } else {
      p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 14, dt);
      p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 14, dt);
      p.rig.leftArm.rotation.x = THREE.MathUtils.damp(p.rig.leftArm.rotation.x, 0, 14, dt);
      p.rig.rightArm.rotation.x = THREE.MathUtils.damp(p.rig.rightArm.rotation.x, 0, 14, dt);
      p.rig.leftArm.rotation.z = 0.18;
      p.rig.rightArm.rotation.z = -0.18;
    }

    // Contact shadow stays projected on nearest ground below
    p.rig.shadowDisc.position.y = Math.max(-p.y + 0.03, 0.03);
    p.rig.shadowDisc.visible = p.grounded;
  }

  private spawnDust(x: number, y: number, count: number, colorHex: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, (Math.random() - 0.5) * 0.5);
      this.fxGroup.add(mesh);
      this.particles.push({
        x: mesh.position.x,
        y: mesh.position.y,
        z: mesh.position.z,
        vx: (Math.random() - 0.5) * 7.5,
        vy: Math.random() * 6.5 + 1.2,
        vz: (Math.random() - 0.5) * 3.5,
        life: 0.48,
        maxLife: 0.48,
        mesh,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 18 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.mesh.position.set(pt.x, pt.y, pt.z);
      const ratio = Math.max(0, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(ratio);
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;

      if (pt.life <= 0) {
        this.fxGroup.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    const alivePlayers = this.players.filter((p) => p.alive);
    const focus = alivePlayers[0] ?? this.players[0];
    if (!focus) return;

    const targetX = focus.x + focus.facing * 2.2 + 1.5;
    const targetY = Math.max(3.6, focus.y + 3.2);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 6.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 5.0, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 17.5, 5.0, dt);

    // Decaying camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.005) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    } else {
      this.shakeIntensity = 0;
    }

    _vec3A.set(this.camera.position.x - 0.8 + shakeX, this.camera.position.y - 1.2 + shakeY, 0);
    this.camera.lookAt(_vec3A);

    // Move keyLight shadow frustum along with the player
    _vec3B.set(this.camera.position.x, 0, 0);
    this.keyLight.position.set(this.camera.position.x + 10, 22, 14);
    this.keyLight.target.position.copy(_vec3B);
    this.keyLight.target.updateMatrixWorld();
  }

  private emitHud(): void {
    const boss = this.monsters.find((m) => this.isMajorBoss(m));
    const leadX = Math.max(...this.players.map((p) => p.x), 0);
    const progress = THREE.MathUtils.clamp(leadX / Math.max(1, this.levelSpec.goalX), 0, 1);

    const activeLine = this.dialogueQueue[this.dialogueIndex];
    const dialogue: DialogueMessage | null = activeLine
      ? {
          speaker: activeLine.speaker,
          speakerName: activeLine.speakerName,
          text: activeLine.text,
          lineIndex: this.dialogueIndex,
          totalLines: this.dialogueQueue.length,
        }
      : null;

    const playerStates: PlayerHudState[] = this.players.map((p) => {
      const def = CHARACTER_MAP[p.slot.characterId];
      return {
        playerIndex: p.slot.playerIndex,
        characterId: p.slot.characterId,
        name: def.name,
        isBot: p.slot.isBot,
        hp: Math.max(0, p.hp),
        maxHp: p.maxHp,
        score: p.score,
        coins: p.coins,
        activePowerUp: p.activePowerUp,
        powerUpTimer: p.powerUpTimer,
        alive: p.alive,
        respawningTimer: p.respawningTimer,
        accentColor: def.secondaryColor,
      };
    });

    this.onHudUpdate({
      status: this.status,
      level: this.levelNumber,
      worldNumber: this.levelSpec.theme.worldNumber,
      worldName: this.levelSpec.theme.name,
      isBossLevel: this.levelSpec.isBossLevel,
      bossHp: boss ? Math.max(0, boss.hp) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      bossName: this.levelSpec.bossName,
      totalScore: this.totalScore,
      totalCoins: this.totalCoins,
      respawnsUsed: this.respawnsUsed,
      maxRespawns: this.maxRespawns,
      comboCount: this.comboCount,
      levelProgress: progress,
      timeElapsed: this.levelTime,
      bannerText: this.bannerText,
      dialogue,
      players: playerStates,
      isNewHighScore: this.isNewHighScore,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopMusic();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.handleResize);

    this.clearGroup(this.worldGroup);
    this.clearGroup(this.actorGroup);
    this.clearGroup(this.bgGroup);
    this.clearGroup(this.fxGroup);
    this.particleGeo.dispose();
    this.projGeo.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
