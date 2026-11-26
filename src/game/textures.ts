import * as THREE from 'three';

export interface ProceduralTextures {
  burlapMap: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  mysteryMap: THREE.CanvasTexture;
  usedBlockMap: THREE.CanvasTexture;
  grassTopMap: THREE.CanvasTexture;
  soilMap: THREE.CanvasTexture;
  metalPlateMap: THREE.CanvasTexture;
  shadowDiscMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 128): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Stitched burlap / cloth texture for Kick the Buddy characters
  const [burlapC, bCtx] = makeCanvas(128);
  bCtx.fillStyle = '#d4a373';
  bCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    bCtx.fillStyle = y % 8 === 0 ? 'rgba(110, 68, 34, 0.14)' : 'rgba(255, 240, 220, 0.08)';
    bCtx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 4) {
    bCtx.fillStyle = x % 8 === 0 ? 'rgba(95, 58, 28, 0.12)' : 'rgba(255, 245, 230, 0.06)';
    bCtx.fillRect(x, 0, 2, 128);
  }
  // Subtle cross-stitch seam line
  bCtx.strokeStyle = 'rgba(72, 42, 18, 0.45)';
  bCtx.lineWidth = 2;
  bCtx.beginPath();
  bCtx.moveTo(64, 0);
  bCtx.lineTo(64, 128);
  bCtx.stroke();
  for (let y = 8; y < 128; y += 14) {
    bCtx.beginPath();
    bCtx.moveTo(57, y);
    bCtx.lineTo(71, y + 6);
    bCtx.moveTo(71, y);
    bCtx.lineTo(57, y + 6);
    bCtx.stroke();
  }
  const burlapMap = finalizeColorTex(burlapC, maxAnisotropy);

  // 2. Mario-style Brick texture
  const [brickC, brCtx] = makeCanvas(128);
  brCtx.fillStyle = '#b45309';
  brCtx.fillRect(0, 0, 128, 128);
  const rows = 4;
  const rowH = 128 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 32;
    for (let c = -1; c < 3; c++) {
      const bx = c * 64 + offset;
      const by = r * rowH;
      brCtx.fillStyle = (r + c) % 2 === 0 ? '#c2410c' : '#b45309';
      brCtx.fillRect(bx + 3, by + 3, 58, rowH - 6);
      brCtx.fillStyle = 'rgba(255,255,255,0.16)';
      brCtx.fillRect(bx + 3, by + 3, 58, 4);
      brCtx.fillStyle = 'rgba(40,12,0,0.35)';
      brCtx.fillRect(bx + 3, by + rowH - 7, 58, 4);
    }
  }
  const brickMap = finalizeColorTex(brickC, maxAnisotropy);

  // 3. ? Mystery Block texture
  const [mysC, mCtx] = makeCanvas(128);
  const mGrad = mCtx.createLinearGradient(0, 0, 128, 128);
  mGrad.addColorStop(0, '#fbbf24');
  mGrad.addColorStop(1, '#d97706');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 128, 128);
  mCtx.strokeStyle = '#78350f';
  mCtx.lineWidth = 8;
  mCtx.strokeRect(4, 4, 120, 120);
  // Corner rivets
  const rivets = [
    [16, 16],
    [112, 16],
    [16, 112],
    [112, 112],
  ];
  for (const [rx, ry] of rivets) {
    mCtx.fillStyle = '#78350f';
    mCtx.beginPath();
    mCtx.arc(rx, ry, 5, 0, Math.PI * 2);
    mCtx.fill();
  }
  // Bold ? glyph
  mCtx.font = '800 84px sans-serif';
  mCtx.textAlign = 'center';
  mCtx.textBaseline = 'middle';
  mCtx.fillStyle = '#78350f';
  mCtx.fillText('?', 67, 70);
  mCtx.fillStyle = '#fffbeb';
  mCtx.fillText('?', 63, 66);
  const mysteryMap = finalizeColorTex(mysC, maxAnisotropy);

  // 4. Used Mystery Block
  const [usedC, uCtx] = makeCanvas(128);
  uCtx.fillStyle = '#78716c';
  uCtx.fillRect(0, 0, 128, 128);
  uCtx.strokeStyle = '#44403c';
  uCtx.lineWidth = 8;
  uCtx.strokeRect(4, 4, 120, 120);
  for (const [rx, ry] of rivets) {
    uCtx.fillStyle = '#44403c';
    uCtx.beginPath();
    uCtx.arc(rx, ry, 5, 0, Math.PI * 2);
    uCtx.fill();
  }
  const usedBlockMap = finalizeColorTex(usedC, maxAnisotropy);

  // 5. Grass Top
  const [grassC, gCtx] = makeCanvas(128);
  gCtx.fillStyle = '#22c55e';
  gCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 65; i++) {
    gCtx.fillStyle = i % 2 === 0 ? '#16a34a' : '#4ade80';
    gCtx.fillRect((i * 29) % 120, (i * 47) % 120, 8, 8);
  }
  const grassTopMap = finalizeColorTex(grassC, maxAnisotropy);

  // 6. Soil / Subsurface
  const [soilC, sCtx] = makeCanvas(128);
  sCtx.fillStyle = '#78350f';
  sCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 55; i++) {
    sCtx.fillStyle = i % 2 === 0 ? '#5c280a' : '#92400e';
    sCtx.fillRect((i * 37) % 118, (i * 53) % 118, 12, 10);
  }
  const soilMap = finalizeColorTex(soilC, maxAnisotropy);

  // 7. Brushed Metal Plate (for fortress / boss / robo)
  const [metC, mtCtx] = makeCanvas(128);
  mtCtx.fillStyle = '#475569';
  mtCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    mtCtx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    mtCtx.fillRect(0, y, 128, 1);
  }
  mtCtx.strokeStyle = '#1e293b';
  mtCtx.lineWidth = 4;
  mtCtx.strokeRect(2, 2, 124, 124);
  const metalPlateMap = finalizeColorTex(metC, maxAnisotropy);

  // 8. Soft radial contact shadow disc
  const [shC, shCtx] = makeCanvas(128);
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  shGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const shadowDiscMap = new THREE.CanvasTexture(shC);
  shadowDiscMap.needsUpdate = true;

  return {
    burlapMap,
    brickMap,
    mysteryMap,
    usedBlockMap,
    grassTopMap,
    soilMap,
    metalPlateMap,
    shadowDiscMap,
    dispose: () => {
      burlapMap.dispose();
      brickMap.dispose();
      mysteryMap.dispose();
      usedBlockMap.dispose();
      grassTopMap.dispose();
      soilMap.dispose();
      metalPlateMap.dispose();
      shadowDiscMap.dispose();
    },
  };
}
