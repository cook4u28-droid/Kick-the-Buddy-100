import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { CharacterDef, MonsterType, PowerUpType } from './types';

export interface BuddyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shadowDisc: THREE.Mesh;
  materialsToTint: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export interface MonsterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLimb: THREE.Object3D;
  rightLimb: THREE.Object3D;
  shadowDisc: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
}

export function createContactShadow(
  tex: ProceduralTextures,
  radius = 0.65,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex.shadowDiscMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

export function createBuddyRig(
  charDef: CharacterDef,
  tex: ProceduralTextures,
  isSoftwareGl = false,
): BuddyRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowDisc = createContactShadow(tex, 0.58);
  root.add(shadowDisc);

  const materialsToTint: THREE.MeshStandardMaterial[] = [];

  const clothMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(charDef.primaryColor),
    map: tex.burlapMap,
    roughness: 0.85,
    metalness: 0.04,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(charDef.skinColor),
    map: tex.burlapMap,
    roughness: 0.82,
    metalness: 0.04,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(charDef.secondaryColor),
    roughness: 0.52,
    metalness: 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(charDef.accentColor),
    roughness: 0.32,
    metalness: 0.58,
  });
  const darkButtonMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.25,
    metalness: 0.35,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.05,
  });

  if (charDef.id === 'robo_buddy') {
    clothMat.metalness = 0.82;
    clothMat.roughness = 0.24;
    clothMat.map = tex.metalPlateMap;
    skinMat.metalness = 0.78;
    skinMat.roughness = 0.26;
    skinMat.map = tex.metalPlateMap;
  }

  materialsToTint.push(clothMat, skinMat, secondaryMat);

  // 1. Torso (bottom-centered above legs: center at y = 0.72)
  const torsoGeo = new THREE.CapsuleGeometry(0.27, 0.28, 6, 14);
  const torso = new THREE.Mesh(torsoGeo, clothMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // 2. Belly Patch / Belt Buckle
  const bellyGeo = new THREE.CylinderGeometry(0.285, 0.285, 0.1, 14);
  const belt = new THREE.Mesh(bellyGeo, secondaryMat);
  belt.position.y = 0.56;
  belt.castShadow = true;
  bodyPivot.add(belt);

  const buckleGeo = new THREE.BoxGeometry(0.14, 0.1, 0.08);
  const buckle = new THREE.Mesh(buckleGeo, accentMat);
  buckle.position.set(0, 0.56, 0.26);
  bodyPivot.add(buckle);

  // 3. Head Group (y = 1.24)
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.24;
  bodyPivot.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.32, 18, 16);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(1.06, 0.96, 0.98);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // 4 & 5. Kick-the-Buddy signature Button Eye (left) + Expressive Eye (right)
  const leftEye = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.04, 12),
    darkButtonMat,
  );
  leftEye.rotation.x = Math.PI / 2;
  leftEye.position.set(-0.11, 0.05, 0.29);
  headGroup.add(leftEye);

  // White X-thread on button eye
  const thread1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.016, 0.02), whiteMat);
  thread1.position.set(-0.11, 0.05, 0.315);
  thread1.rotation.z = Math.PI / 4;
  headGroup.add(thread1);
  const thread2 = thread1.clone();
  thread2.rotation.z = -Math.PI / 4;
  headGroup.add(thread2);

  const rightEyeWhite = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 10),
    whiteMat,
  );
  rightEyeWhite.scale.set(1, 1.15, 0.55);
  rightEyeWhite.position.set(0.12, 0.05, 0.28);
  headGroup.add(rightEyeWhite);

  const rightPupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 8),
    darkButtonMat,
  );
  rightPupil.position.set(0.13, 0.05, 0.325);
  headGroup.add(rightPupil);

  // Stitched Grin
  const smileCurve = new THREE.TorusGeometry(0.11, 0.018, 6, 12, Math.PI * 0.85);
  const smile = new THREE.Mesh(smileCurve, darkButtonMat);
  smile.rotation.z = Math.PI + Math.PI * 0.075;
  smile.position.set(0, -0.08, 0.28);
  headGroup.add(smile);

  // 6 & 7. Arms (shoulder pivots)
  const makeArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.32, 0.84, 0);
    const armMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.085, 0.22, 4, 10),
      clothMat,
    );
    armMesh.position.y = -0.15;
    armMesh.castShadow = true;
    armPivot.add(armMesh);

    const glove = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      charDef.id === 'pirate_buddy' && side === 1 ? accentMat : whiteMat,
    );
    glove.position.y = -0.31;
    glove.castShadow = true;
    armPivot.add(glove);

    if (charDef.id === 'pirate_buddy' && side === 1) {
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI * 1.4),
        accentMat,
      );
      hook.position.set(0, -0.43, 0.02);
      armPivot.add(hook);
    }

    return armPivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // 8 & 9. Legs (hip pivots) -> soles touch y = 0
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.14, 0.44, 0);
    const legMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.095, 0.18, 4, 10),
      clothMat,
    );
    legMesh.position.y = -0.18;
    legMesh.castShadow = true;
    legPivot.add(legMesh);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.14, 0.3),
      secondaryMat,
    );
    shoe.position.set(0, -0.37, 0.05);
    shoe.castShadow = true;
    legPivot.add(shoe);

    return legPivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // 10+. Character-specific Headgear & Accessories (composite 3-12 parts)
  if (charDef.id === 'buddy') {
    const bandana = new THREE.Mesh(
      new THREE.TorusGeometry(0.31, 0.055, 8, 18),
      secondaryMat,
    );
    bandana.rotation.x = Math.PI / 2;
    bandana.position.y = 0.15;
    headGroup.add(bandana);

    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), secondaryMat);
    knot.rotation.z = 0.8;
    knot.position.set(-0.33, 0.16, -0.06);
    headGroup.add(knot);
  } else if (charDef.id === 'super_buddy') {
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.335, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      secondaryMat,
    );
    capDome.position.y = 0.04;
    headGroup.add(capDome);

    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.05, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      secondaryMat,
    );
    capBrim.position.set(0, 0.12, 0.16);
    headGroup.add(capBrim);

    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), whiteMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.22, 0.29);
    headGroup.add(emblem);

    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.08), darkButtonMat);
    mustache.position.set(0, -0.02, 0.31);
    headGroup.add(mustache);
  } else if (charDef.id === 'ninja_buddy') {
    const hood = new THREE.Mesh(
      new THREE.TorusGeometry(0.315, 0.06, 8, 16),
      secondaryMat,
    );
    hood.rotation.x = Math.PI / 2;
    hood.position.y = 0.14;
    headGroup.add(hood);

    const katana = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8),
      accentMat,
    );
    katana.rotation.z = -0.65;
    katana.position.set(-0.04, 0.86, -0.26);
    bodyPivot.add(katana);
  } else if (charDef.id === 'robo_buddy') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.9,
        roughness: 0.15,
        metalness: 0.8,
      }),
    );
    visor.position.set(0, 0.06, 0.26);
    headGroup.add(visor);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.26, 8), accentMat);
    antenna.position.y = 0.42;
    headGroup.add(antenna);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), secondaryMat);
    tip.position.y = 0.55;
    headGroup.add(tip);
  } else if (charDef.id === 'viking_buddy') {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 }),
    );
    helm.position.y = 0.06;
    headGroup.add(helm);

    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 10), whiteMat);
      horn.position.set(side * 0.3, 0.26, 0);
      horn.rotation.z = -side * 0.65;
      headGroup.add(horn);
    });
  } else if (charDef.id === 'astro_buddy') {
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 0.42,
      depthWrite: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.41, 18, 14), domeMat);
    dome.renderOrder = 3;
    headGroup.add(dome);

    const jetpack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.18), secondaryMat);
    jetpack.position.set(0, 0.76, -0.26);
    bodyPivot.add(jetpack);
  } else if (charDef.id === 'pirate_buddy') {
    const hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 3), darkButtonMat);
    hatBase.position.y = 0.27;
    hatBase.rotation.y = Math.PI / 6;
    headGroup.add(hatBase);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.22, 10), darkButtonMat);
    crown.position.y = 0.36;
    headGroup.add(crown);
  } else if (charDef.id === 'dragon_buddy') {
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 8), accentMat);
      horn.position.set(side * 0.18, 0.32, -0.05);
      horn.rotation.z = -side * 0.3;
      horn.rotation.x = -0.3;
      headGroup.add(horn);
    });
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 8), clothMat);
    tail.rotation.x = -1.2;
    tail.position.set(0, 0.52, -0.32);
    bodyPivot.add(tail);
  }

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadowDisc,
    materialsToTint,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}

export function createMonsterRig(
  type: MonsterType,
  scale: number,
  tex: ProceduralTextures,
): MonsterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadowDisc = createContactShadow(tex, 0.58 * scale);
  root.add(shadowDisc);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  let leftLimb: THREE.Object3D = new THREE.Group();
  let rightLimb: THREE.Object3D = new THREE.Group();

  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  if (type === 'goober') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55, metalness: 0.08 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.78 });
    hitFlashMaterials.push(capMat, stemMat);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.44, 12), stemMat);
    stem.position.y = 0.38;
    stem.castShadow = true;
    bodyGroup.add(stem);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      capMat,
    );
    cap.position.y = 0.48;
    cap.castShadow = true;
    bodyGroup.add(cap);

    // Angry brows & eyes
    const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), eyeWhiteMat);
    lEye.position.set(-0.12, 0.46, 0.24);
    const rEye = lEye.clone();
    rEye.position.x = 0.12;
    bodyGroup.add(lEye, rEye);

    const lPupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), pupilMat);
    lPupil.position.set(-0.11, 0.46, 0.31);
    const rPupil = lPupil.clone();
    rPupil.position.x = 0.11;
    bodyGroup.add(lPupil, rPupil);

    const footGeo = new THREE.BoxGeometry(0.18, 0.14, 0.26);
    leftLimb = new THREE.Mesh(footGeo, pupilMat);
    leftLimb.position.set(-0.15, 0.08, 0);
    rightLimb = new THREE.Mesh(footGeo, pupilMat);
    rightLimb.position.set(0.15, 0.08, 0);
    bodyGroup.add(leftLimb, rightLimb);
  } else if (type === 'spiky') {
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      roughness: 0.35,
      metalness: 0.35,
    });
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.85,
    });
    hitFlashMaterials.push(shellMat);

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      shellMat,
    );
    shell.position.y = 0.26;
    shell.castShadow = true;
    bodyGroup.add(shell);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 16), eyeWhiteMat);
    rim.position.y = 0.24;
    bodyGroup.add(rim);

    // 5 metallic dorsal spikes
    const spikeGeo = new THREE.ConeGeometry(0.09, 0.32, 8);
    const spikeOffsets: [number, number, number, number][] = [
      [0, 0.78, 0, 0],
      [-0.24, 0.66, 0, 0.55],
      [0.24, 0.66, 0, -0.55],
      [0, 0.66, 0.24, 0.55],
      [0, 0.66, -0.24, -0.55],
    ];
    spikeOffsets.forEach(([sx, sy, sz, rot], idx) => {
      const sp = new THREE.Mesh(spikeGeo, spikeMat);
      sp.position.set(sx, sy, sz);
      if (idx < 3) sp.rotation.z = rot;
      else sp.rotation.x = rot;
      bodyGroup.add(sp);
    });

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeWhiteMat);
    eyeL.position.set(-0.14, 0.32, 0.38);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;
    bodyGroup.add(eyeL, eyeR);

    const footMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
    leftLimb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.24), footMat);
    leftLimb.position.set(-0.2, 0.08, 0.06);
    rightLimb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.24), footMat);
    rightLimb.position.set(0.2, 0.08, 0.06);
    bodyGroup.add(leftLimb, rightLimb);
  } else if (type === 'chomper') {
    const headMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4, metalness: 0.15 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
    hitFlashMaterials.push(headMat, stemMat);

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.8, 10), stemMat);
    stalk.position.y = 0.4;
    bodyGroup.add(stalk);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), headMat);
    bulb.position.y = 0.95;
    bulb.castShadow = true;
    bodyGroup.add(bulb);

    // White teeth ring
    for (let t = 0; t < 4; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 6), eyeWhiteMat);
      tooth.position.set(-0.15 + t * 0.1, 0.92, 0.32);
      tooth.rotation.x = Math.PI / 2;
      bodyGroup.add(tooth);
    }

    leftLimb = bulb;
    rightLimb = stalk;
  } else if (type === 'batbot') {
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.78,
      roughness: 0.28,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x9333ea,
      roughness: 0.45,
      metalness: 0.2,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    hitFlashMaterials.push(coreMat, wingMat);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), coreMat);
    core.position.y = 0.55;
    core.castShadow = true;
    bodyGroup.add(core);

    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), lensMat);
    lens.position.set(0, 0.55, 0.28);
    bodyGroup.add(lens);

    const wingGeo = new THREE.BoxGeometry(0.55, 0.08, 0.24);
    leftLimb = new THREE.Group();
    leftLimb.position.set(-0.32, 0.62, 0);
    const lWingMesh = new THREE.Mesh(wingGeo, wingMat);
    lWingMesh.position.x = -0.26;
    leftLimb.add(lWingMesh);

    rightLimb = new THREE.Group();
    rightLimb.position.set(0.32, 0.62, 0);
    const rWingMesh = new THREE.Mesh(wingGeo, wingMat);
    rWingMesh.position.x = 0.26;
    rightLimb.add(rWingMesh);

    bodyGroup.add(leftLimb, rightLimb);
  } else if (type === 'boss') {
    // BOSS: 10-part Mega Ragdoll-Bowser Mech
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      map: tex.metalPlateMap,
      roughness: 0.35,
      metalness: 0.65,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.45,
      metalness: 0.4,
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.28,
      metalness: 0.1,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    hitFlashMaterials.push(armorMat, bellyMat);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.0, 14), armorMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const chestCore = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), coreMat);
    chestCore.position.set(0, 0.9, 0.46);
    bodyGroup.add(chestCore);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), armorMat);
    head.position.y = 1.6;
    head.castShadow = true;
    bodyGroup.add(head);

    // Crown & Horns
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 8), bellyMat);
    crown.position.y = 2.02;
    bodyGroup.add(crown);

    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 8), hornMat);
      horn.position.set(side * 0.34, 1.92, 0.05);
      horn.rotation.z = -side * 0.55;
      bodyGroup.add(horn);
    });

    // Glowing angry eyes
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), bellyMat);
      eye.position.set(side * 0.16, 1.66, 0.4);
      eye.rotation.z = -side * 0.22;
      bodyGroup.add(eye);
    });

    // Articulated Smash Arms
    const armGeo = new THREE.CapsuleGeometry(0.16, 0.42, 4, 10);
    leftLimb = new THREE.Group();
    leftLimb.position.set(-0.68, 1.15, 0);
    const lArmM = new THREE.Mesh(armGeo, armorMat);
    lArmM.position.y = -0.25;
    leftLimb.add(lArmM);
    const lFist = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), bellyMat);
    lFist.position.y = -0.52;
    leftLimb.add(lFist);

    rightLimb = new THREE.Group();
    rightLimb.position.set(0.68, 1.15, 0);
    const rArmM = new THREE.Mesh(armGeo, armorMat);
    rArmM.position.y = -0.25;
    rightLimb.add(rArmM);
    const rFist = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), bellyMat);
    rFist.position.y = -0.52;
    rightLimb.add(rFist);

    bodyGroup.add(leftLimb, rightLimb);

    // Legs
    [-1, 1].forEach((side) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.4, 10), bellyMat);
      leg.position.set(side * 0.3, 0.2, 0);
      bodyGroup.add(leg);
    });
  } else if (type === 'mojo_jojo') {
    // MOJO JOJO: Green-skinned cyber-ape mastermind with tall white/purple brain helmet & cape
    const apeSkinMat = new THREE.MeshStandardMaterial({
      color: 0x4d7c0f,
      roughness: 0.65,
      metalness: 0.08,
    });
    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x312e81,
      roughness: 0.48,
      metalness: 0.2,
    });
    const helmetMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.35,
    });
    const capeMat = new THREE.MeshStandardMaterial({
      color: 0x7e22ce,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const angryEyeMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.85,
    });
    hitFlashMaterials.push(apeSkinMat, suitMat, helmetMat);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.42, 6, 12), suitMat);
    torso.position.y = 0.72;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.14, 14), capeMat);
    belt.position.y = 0.56;
    bodyGroup.add(belt);

    const cape = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.05, 8, 1, true), capeMat);
    cape.position.set(0, 0.68, -0.34);
    cape.rotation.x = 0.22;
    bodyGroup.add(cape);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), apeSkinMat);
    head.position.y = 1.32;
    head.castShadow = true;
    bodyGroup.add(head);

    // Signature tall domed brain helmet with purple bands
    const helmetDome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, 0.58, 16),
      helmetMat,
    );
    helmetDome.position.y = 1.72;
    helmetDome.castShadow = true;
    bodyGroup.add(helmetDome);

    const helmetCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), helmetMat);
    helmetCap.position.y = 2.01;
    bodyGroup.add(helmetCap);

    const helmetStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16), capeMat);
    helmetStripe.position.y = 1.48;
    bodyGroup.add(helmetStripe);

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), angryEyeMat);
      eye.position.set(side * 0.12, 1.36, 0.32);
      bodyGroup.add(eye);
    });

    const armGeo = new THREE.CapsuleGeometry(0.12, 0.32, 4, 8);
    leftLimb = new THREE.Group();
    leftLimb.position.set(-0.46, 0.96, 0);
    const lA = new THREE.Mesh(armGeo, apeSkinMat);
    lA.position.y = -0.2;
    const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), helmetMat);
    lGlove.position.y = -0.4;
    leftLimb.add(lA, lGlove);

    rightLimb = new THREE.Group();
    rightLimb.position.set(0.46, 0.96, 0);
    const rA = new THREE.Mesh(armGeo, apeSkinMat);
    rA.position.y = -0.2;
    const rGlove = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), helmetMat);
    rGlove.position.y = -0.4;
    rightLimb.add(rA, rGlove);

    bodyGroup.add(leftLimb, rightLimb);

    [-1, 1].forEach((side) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.32, 10), helmetMat);
      leg.position.set(side * 0.2, 0.16, 0);
      bodyGroup.add(leg);
    });
  } else if (type === 'devil') {
    // THE DEVIL: Crimson horned Lord of Hell with bat wings, flaming trident & ember eyes
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.42,
      metalness: 0.25,
    });
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.28,
      metalness: 0.72,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.1,
      roughness: 0.15,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x450a0a,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    hitFlashMaterials.push(skinMat, obsidianMat);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.05, 14), skinMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const chestPlate = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), emberMat);
    chestPlate.position.set(0, 0.92, 0.44);
    bodyGroup.add(chestPlate);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 14), skinMat);
    head.position.y = 1.62;
    head.castShadow = true;
    bodyGroup.add(head);

    // Curved Obsidian Horns
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.58, 10), obsidianMat);
      horn.position.set(side * 0.28, 2.02, 0.04);
      horn.rotation.z = -side * 0.42;
      horn.rotation.x = -0.18;
      bodyGroup.add(horn);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.08), emberMat);
      eye.position.set(side * 0.15, 1.68, 0.36);
      eye.rotation.z = -side * 0.24;
      bodyGroup.add(eye);
    });

    // Bat Wings
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08), wingMat);
      wing.position.set(side * 0.82, 1.18, -0.35);
      wing.rotation.z = side * 0.28;
      wing.rotation.y = -side * 0.25;
      bodyGroup.add(wing);
    });

    // Arms + Flaming Trident on right hand
    const armGeo = new THREE.CapsuleGeometry(0.14, 0.38, 4, 8);
    leftLimb = new THREE.Group();
    leftLimb.position.set(-0.6, 1.15, 0);
    const lArm = new THREE.Mesh(armGeo, skinMat);
    lArm.position.y = -0.22;
    leftLimb.add(lArm);

    rightLimb = new THREE.Group();
    rightLimb.position.set(0.6, 1.15, 0);
    const rArm = new THREE.Mesh(armGeo, skinMat);
    rArm.position.y = -0.22;
    rightLimb.add(rArm);

    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.65, 8), obsidianMat);
    staff.position.set(0.08, -0.1, 0.32);
    staff.rotation.x = 0.35;
    rightLimb.add(staff);

    const tridentTip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 6), emberMat);
    tridentTip.position.set(0.08, 0.62, 0.6);
    tridentTip.rotation.x = 0.35;
    rightLimb.add(tridentTip);

    bodyGroup.add(leftLimb, rightLimb);

    // Legs
    [-1, 1].forEach((side) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.38, 10), obsidianMat);
      leg.position.set(side * 0.26, 0.19, 0);
      bodyGroup.add(leg);
    });
  }

  bodyGroup.scale.setScalar(scale);

  return {
    root,
    bodyGroup,
    leftLimb,
    rightLimb,
    shadowDisc,
    hitFlashMaterials,
  };
}

export function createPrincessBuddyRig(tex: ProceduralTextures): {
  root: THREE.Group;
  rightArm: THREE.Group;
} {
  const root = new THREE.Group();
  const shadow = createContactShadow(tex, 0.58);
  root.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    map: tex.burlapMap,
    roughness: 0.8,
  });
  const gownMat = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    roughness: 0.55,
    metalness: 0.1,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.85,
    roughness: 0.2,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

  // Royal Gown Skirt
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.9, 14), gownMat);
  skirt.position.y = 0.45;
  skirt.castShadow = true;
  root.add(skirt);

  // Sash
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.24, 12), goldMat);
  sash.position.y = 0.88;
  root.add(sash);

  // Stitched Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), skinMat);
  head.position.y = 1.24;
  head.castShadow = true;
  root.add(head);

  // Signature Button Eye + Expressive Eye
  const btnEye = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12), darkMat);
  btnEye.rotation.x = Math.PI / 2;
  btnEye.position.set(-0.11, 1.28, 0.28);
  root.add(btnEye);

  const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), whiteMat);
  rEye.position.set(0.11, 1.28, 0.28);
  const rPupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), darkMat);
  rPupil.position.set(0.11, 1.28, 0.33);
  root.add(rEye, rPupil);

  // Golden Crown + Gem
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.18, 6), goldMat);
  crown.position.y = 1.58;
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.07, 0),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.5 }),
  );
  gem.position.set(0, 1.62, 0.17);
  root.add(crown, gem);

  // Waving Right Arm
  const rightArm = new THREE.Group();
  rightArm.position.set(0.3, 0.92, 0);
  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), gownMat);
  armMesh.position.y = -0.14;
  rightArm.add(armMesh);
  root.add(rightArm);

  return { root, rightArm };
}

export function createPowerUpMesh(type: PowerUpType): THREE.Group {
  const group = new THREE.Group();

  if (type === 'mushroom') {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.32, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 }),
    );
    stem.position.y = 0.16;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }),
    );
    cap.position.y = 0.28;
    const spotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const spot1 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), spotMat);
    spot1.position.set(0, 0.56, 0.2);
    const spot2 = spot1.clone();
    spot2.position.set(0.2, 0.45, -0.05);
    group.add(stem, cap, spot1, spot2);
  } else if (type === 'fire') {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 }),
    );
    stem.position.y = 0.18;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.08, 8, 16),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.5,
        roughness: 0.3,
      }),
    );
    ring.position.y = 0.48;
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.7,
      }),
    );
    core.position.y = 0.48;
    group.add(stem, ring, core);
  } else if (type === 'star') {
    const shape = new THREE.Shape();
    const outer = 0.36;
    const inner = 0.16;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 2,
    });
    starGeo.center();
    const starMesh = new THREE.Mesh(
      starGeo,
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        metalness: 0.65,
        roughness: 0.2,
      }),
    );
    starMesh.position.y = 0.42;
    group.add(starMesh);
  } else if (type === 'magnet') {
    const uShape = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.08, 10, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.7, roughness: 0.25 }),
    );
    uShape.rotation.z = Math.PI;
    uShape.position.y = 0.45;
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), tipMat);
    tipL.position.set(-0.24, 0.52, 0);
    const tipR = tipL.clone();
    tipR.position.x = 0.24;
    group.add(uShape, tipL, tipR);
  } else {
    // Spring boot
    const coil = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.16, 0.045, 32, 8, 2, 3),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.8, roughness: 0.2 }),
    );
    coil.position.y = 0.32;
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.12, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 }),
    );
    sole.position.y = 0.54;
    group.add(coil, sole);
  }

  return group;
}

export function createPipeGroup(height: number, pipeColor: string): THREE.Group {
  const group = new THREE.Group();
  const pipeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pipeColor),
    roughness: 0.28,
    metalness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x052e16,
    roughness: 0.9,
    metalness: 0.0,
  });

  const bodyH = Math.max(0.6, height - 0.42);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, bodyH, 20), pipeMat);
  body.position.y = bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;

  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.42, 20), pipeMat);
  lip.position.y = height - 0.21;
  lip.castShadow = true;
  lip.receiveShadow = true;

  const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 16), darkMat);
  throat.position.y = height - 0.01;

  group.add(body, lip, throat);
  return group;
}

export function createCoinMesh(): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
    metalness: 0.85,
    roughness: 0.18,
  });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 16), goldMat);
  rim.rotation.x = Math.PI / 2;
  const inner = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.32, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.7, roughness: 0.25 }),
  );
  group.add(rim, inner);
  return group;
}

export function createGoalStructure(accentColor: string, isBossLevel: boolean): {
  group: THREE.Group;
  flagMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.88,
    roughness: 0.18,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.6,
    metalness: 0.3,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.85,
    roughness: 0.2,
  });

  // Flagpole base + pole + finial
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 1.1), baseMat);
  base.position.y = 0.3;
  base.castShadow = true;
  base.receiveShadow = true;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 6.6, 12), poleMat);
  pole.position.y = 3.6;
  pole.castShadow = true;

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), goldMat);
  finial.position.y = 7.0;

  const flagMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isBossLevel ? '#ef4444' : accentColor),
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const flagMesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 0.08), flagMat);
  flagMesh.position.set(0.68, 6.2, 0);

  group.add(base, pole, finial, flagMesh);

  // Miniature Mario-style Castle right behind flagpole (+3.8m right)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: isBossLevel ? 0x3f3f46 : 0x9a3412,
    roughness: 0.78,
    metalness: 0.1,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 });

  const keep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 2.6), stoneMat);
  keep.position.set(3.8, 1.5, -0.8);
  keep.castShadow = true;
  keep.receiveShadow = true;
  group.add(keep);

  const turret = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.8), stoneMat);
  turret.position.set(3.8, 3.6, -0.8);
  turret.castShadow = true;
  group.add(turret);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.2, 4), flagMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(3.8, 4.95, -0.8);
  group.add(roof);

  const door = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 12), doorMat);
  door.rotation.x = Math.PI / 2;
  door.position.set(3.8, 1.0, 0.5);
  const doorBottom = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.3), doorMat);
  doorBottom.position.set(3.8, 0.5, 0.5);
  group.add(door, doorBottom);

  return { group, flagMesh };
}
