import {useFrame} from '@react-three/fiber';
import React, {useRef} from 'react';
import * as THREE from 'three';
import {HERO_CLASSES, WEAPONS} from '../constants';
import {type ArmorId, type HeroClassId, type WeaponId} from '../types';

/** Renders any of the 10 dual-hand weapons oriented forward along -Z. */
export function WeaponMesh3D({
  weaponId,
  hand = 'right',
}: {
  weaponId: WeaponId;
  hand?: 'left' | 'right';
}) {
  const def = WEAPONS[weaponId];
  const mirror = hand === 'left' ? -1 : 1;

  if (weaponId === 'battle_axe') {
    return (
      <group position={[0, -0.58, -0.22]} rotation={[Math.PI * 0.42, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.035, 0.04, 1.05, 8]} />
          <meshStandardMaterial color="#6b3e26" roughness={0.85} />
        </mesh>
        <mesh position={[0.16 * mirror, 0.34, 0]} castShadow>
          <boxGeometry args={[0.32, 0.36, 0.06]} />
          <meshStandardMaterial
            color={def.color}
            metalness={0.75}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[-0.12 * mirror, 0.34, 0]} castShadow>
          <boxGeometry args={[0.18, 0.24, 0.05]} />
          <meshStandardMaterial
            color={def.accentColor}
            metalness={0.5}
            roughness={0.35}
          />
        </mesh>
      </group>
    );
  }

  if (weaponId === 'magic_staff' || weaponId === 'duck_wand') {
    const isBeeWand = weaponId === 'duck_wand';
    return (
      <group position={[0, -0.55, -0.26]} rotation={[Math.PI * 0.38, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.032, 0.04, 1.25, 8]} />
          <meshStandardMaterial
            color={isBeeWand ? '#a16207' : '#4c1d95'}
            roughness={0.7}
          />
        </mesh>
        {/* Glowing Orb / Honeycomb Crystal */}
        <mesh position={[0, 0.72, 0]}>
          <dodecahedronGeometry args={[0.17, 0]} />
          <meshStandardMaterial
            color={def.accentColor}
            emissive={def.accentColor}
            emissiveIntensity={1.6}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.14, 0.03, 6, 12]} />
          <meshStandardMaterial
            color="#fbbf24"
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
      </group>
    );
  }

  if (weaponId === 'flintlock' || weaponId === 'dragon_handcannon') {
    const isCannon = weaponId === 'dragon_handcannon';
    return (
      <group position={[0, -0.58, -0.22]}>
        {/* Grip */}
        <mesh position={[0, -0.04, 0.05]} rotation={[0.35, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.22, 0.12]} />
          <meshStandardMaterial color="#78350f" roughness={0.8} />
        </mesh>
        {/* Barrel pointing -Z */}
        <mesh
          position={[0, 0.06, isCannon ? -0.26 : -0.22]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow>
          <cylinderGeometry
            args={[
              isCannon ? 0.13 : 0.055,
              isCannon ? 0.11 : 0.045,
              isCannon ? 0.65 : 0.52,
              10,
            ]}
          />
          <meshStandardMaterial
            color={isCannon ? '#334155' : '#64748b'}
            metalness={0.85}
            roughness={0.25}
          />
        </mesh>
        {/* Brass Muzzle Ring */}
        <mesh
          position={[0, 0.06, isCannon ? -0.58 : -0.47]}
          rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry
            args={[isCannon ? 0.13 : 0.058, isCannon ? 0.03 : 0.018, 6, 12]}
          />
          <meshStandardMaterial
            color={def.accentColor}
            emissive={isCannon ? '#ef4444' : '#000000'}
            emissiveIntensity={isCannon ? 0.8 : 0}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
      </group>
    );
  }

  if (weaponId === 'battle_lute') {
    return (
      <group position={[0, -0.58, -0.25]} rotation={[Math.PI * 0.4, 0, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.72, 6]} />
          <meshStandardMaterial color="#92400e" roughness={0.75} />
        </mesh>
        <mesh position={[0, -0.1, 0]} scale={[1.1, 1.35, 0.45]} castShadow>
          <sphereGeometry args={[0.22, 10, 10]} />
          <meshStandardMaterial color="#d97706" roughness={0.65} />
        </mesh>
        <mesh position={[0, -0.1, -0.1]}>
          <cylinderGeometry args={[0.08, 0.08, 0.03, 10]} />
          <meshStandardMaterial
            color="#f472b6"
            emissive="#f472b6"
            emissiveIntensity={1.2}
          />
        </mesh>
      </group>
    );
  }

  if (weaponId === 'twin_dagger') {
    return (
      <group position={[0, -0.6, -0.24]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.24, 6]} />
          <meshStandardMaterial color="#1f2937" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.32, 0]} castShadow>
          <coneGeometry args={[0.06, 0.46, 4]} />
          <meshStandardMaterial
            color="#e2e8f0"
            emissive="#10b981"
            emissiveIntensity={0.45}
            metalness={0.85}
            roughness={0.18}
          />
        </mesh>
      </group>
    );
  }

  if (weaponId === 'sun_mace') {
    return (
      <group position={[0, -0.58, -0.24]} rotation={[Math.PI * 0.42, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.035, 0.04, 0.95, 8]} />
          <meshStandardMaterial color="#78350f" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.46, 8]} />
          <meshStandardMaterial
            color="#facc15"
            emissive="#eab308"
            emissiveIntensity={0.5}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
      </group>
    );
  }

  if (weaponId === 'chi_glove') {
    return (
      <group position={[0, -0.66, -0.06]}>
        <mesh castShadow>
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshStandardMaterial
            color="#f97316"
            emissive="#fb923c"
            emissiveIntensity={1.1}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.18, 0.03, 6, 12]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#fde047"
            emissiveIntensity={1.4}
          />
        </mesh>
      </group>
    );
  }

  // Comically Large Blade (greatsword)
  return (
    <group position={[0, -0.58, -0.32]} rotation={[Math.PI * 0.42, 0, 0]}>
      <mesh position={[0, -0.1, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.35, 8]} />
        <meshStandardMaterial color="#475569" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.1, 0]} castShadow>
        <boxGeometry args={[0.42, 0.08, 0.1]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.24, 1.45, 0.06]} />
        <meshStandardMaterial
          color="#e2e8f0"
          emissive="#38bdf8"
          emissiveIntensity={0.35}
          metalness={0.85}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

/**
 * Articulated 3D Hero Character supporting all 6 classes, dual-hand live weapons,
 * visible silly armor (Dad Jeans, Tin Foil Crown, Socks & Sandals, Cozy Bathrobe),
 * and ref-driven left/right attack animations. Authored facing -Z, feet at Y = 0.
 */
export function HeroCharacter3D({
  classId,
  leftWeapon,
  rightWeapon,
  ownedArmor,
  animRef,
  isMoving,
}: {
  classId: HeroClassId;
  leftWeapon: WeaponId;
  rightWeapon: WeaponId;
  ownedArmor: ArmorId[];
  animRef: React.MutableRefObject<{
    leftSwing: number;
    rightSwing: number;
    wrath: number;
    shieldTime: number;
    hitFlash: number;
  }>;
  isMoving: boolean;
}) {
  const def = HERO_CLASSES[classId];
  const hasDadJeans = ownedArmor.includes('dad_jeans');
  const hasTinfoil = ownedArmor.includes('tinfoil_crown');
  const hasSocksSandals = ownedArmor.includes('socks_sandals');
  const hasBathrobe = ownedArmor.includes('arch_bathrobe');

  const rootRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const shieldRef = useRef<THREE.Mesh>(null);

  const pantsColor = hasDadJeans ? '#3b6ea5' : def.pantsColor;
  const torsoColor = hasBathrobe ? '#38bdf8' : def.clothesColor;

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const anim = animRef.current;
    const walkFreq = 12;
    const legAmp = isMoving ? 0.65 : 0;

    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = Math.sin(t * walkFreq) * legAmp;
      rightLegRef.current.rotation.x =
        Math.sin(t * walkFreq + Math.PI) * legAmp;
    }

    if (leftArmRef.current) {
      const swing =
        anim.leftSwing > 0 ? -Math.sin(anim.leftSwing * Math.PI) * 1.9 : 0;
      leftArmRef.current.rotation.x =
        swing + (isMoving ? Math.sin(t * walkFreq + Math.PI) * 0.45 : -0.15);
    }

    if (rightArmRef.current) {
      const swing =
        anim.rightSwing > 0 ? -Math.sin(anim.rightSwing * Math.PI) * 1.9 : 0;
      rightArmRef.current.rotation.x =
        swing + (isMoving ? Math.sin(t * walkFreq) * 0.45 : -0.15);
    }

    // Barbarian grows bigger as Wrath rises!
    if (rootRef.current) {
      const rageScale =
        classId === 'barbarian' ? 1 + anim.wrath * 0.28 : 1 + anim.wrath * 0.08;
      rootRef.current.scale.set(rageScale, rageScale, rageScale);
    }

    if (auraRef.current) {
      const showAura = anim.wrath > 0.18;
      auraRef.current.visible = showAura;
      if (showAura) {
        const pulse = 1 + Math.sin(t * 10) * 0.08 + anim.wrath * 0.35;
        auraRef.current.scale.set(pulse, pulse, 1);
      }
    }

    if (shieldRef.current) {
      shieldRef.current.visible = anim.shieldTime > 0;
      if (anim.shieldTime > 0) {
        shieldRef.current.rotation.y = t * 2.5;
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* Ground Wrath / Class Aura Ring */}
      <mesh
        ref={auraRef}
        position={[0, 0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}>
        <ringGeometry args={[0.68, 0.96, 24]} />
        <meshBasicMaterial
          color={classId === 'barbarian' ? '#ef4444' : def.accentColor}
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Paladin Radiant Shield Bubble */}
      <mesh ref={shieldRef} position={[0, 1.05, 0]} visible={false}>
        <icosahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#facc15"
          emissiveIntensity={0.8}
          transparent
          opacity={0.28}
          wireframe
        />
      </mesh>

      {/* Head */}
      <group position={[0, 1.76, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.25, 14, 14]} />
          <meshStandardMaterial color={def.skinColor} roughness={0.7} />
        </mesh>
        {/* Expressive Eyes facing -Z */}
        <mesh position={[-0.08, 0.04, -0.22]}>
          <sphereGeometry args={[0.036, 8, 8]} />
          <meshStandardMaterial color="#111827" roughness={0.2} />
        </mesh>
        <mesh position={[0.08, 0.04, -0.22]}>
          <sphereGeometry args={[0.036, 8, 8]} />
          <meshStandardMaterial color="#111827" roughness={0.2} />
        </mesh>
        {/* Angry Eyebrows for Barbarian */}
        {classId === 'barbarian' && (
          <>
            <mesh position={[-0.09, 0.11, -0.23]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.1, 0.03, 0.03]} />
              <meshStandardMaterial color="#451a03" />
            </mesh>
            <mesh position={[0.09, 0.11, -0.23]} rotation={[0, 0, 0.35]}>
              <boxGeometry args={[0.1, 0.03, 0.03]} />
              <meshStandardMaterial color="#451a03" />
            </mesh>
          </>
        )}

        {/* Class Headgear */}
        {classId === 'barbarian' && (
          <group position={[0, 0.1, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.26, 0.27, 0.16, 10]} />
              <meshStandardMaterial
                color="#57534e"
                metalness={0.7}
                roughness={0.35}
              />
            </mesh>
            <mesh
              position={[-0.28, 0.12, 0]}
              rotation={[0, 0, 0.7]}
              castShadow>
              <coneGeometry args={[0.07, 0.32, 6]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.6} />
            </mesh>
            <mesh
              position={[0.28, 0.12, 0]}
              rotation={[0, 0, -0.7]}
              castShadow>
              <coneGeometry args={[0.07, 0.32, 6]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.6} />
            </mesh>
          </group>
        )}

        {classId === 'wizard' && (
          <group position={[0, 0.18, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.05, 14]} />
              <meshStandardMaterial color="#4c1d95" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.32, 0.03]} rotation={[-0.12, 0, 0]} castShadow>
              <coneGeometry args={[0.25, 0.65, 10]} />
              <meshStandardMaterial color="#5b21b6" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.25, 0.25, 0.08, 12]} />
              <meshStandardMaterial
                color="#fbbf24"
                emissive="#fbbf24"
                emissiveIntensity={0.6}
              />
            </mesh>
          </group>
        )}

        {classId === 'bard' && (
          <group position={[0, 0.17, 0]} rotation={[0.08, 0, 0.12]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.36, 0.36, 0.06, 12]} />
              <meshStandardMaterial color="#9d174d" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.12, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.25, 0.2, 10]} />
              <meshStandardMaterial color="#be185d" roughness={0.75} />
            </mesh>
            {/* Jaunty Feather */}
            <mesh position={[0.22, 0.26, 0.05]} rotation={[0.2, 0, -0.45]}>
              <boxGeometry args={[0.06, 0.38, 0.1]} />
              <meshStandardMaterial
                color="#fde047"
                emissive="#fde047"
                emissiveIntensity={0.4}
              />
            </mesh>
          </group>
        )}

        {classId === 'paladin' && (
          <group position={[0, 0.08, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.28, 0.29, 0.28, 12]} />
              <meshStandardMaterial
                color="#facc15"
                metalness={0.85}
                roughness={0.22}
              />
            </mesh>
            <mesh position={[0, 0.24, 0]} castShadow>
              <boxGeometry args={[0.08, 0.22, 0.42]} />
              <meshStandardMaterial color="#ef4444" roughness={0.6} />
            </mesh>
          </group>
        )}

        {classId === 'rogue' && (
          <group position={[0, 0.06, 0.02]}>
            <mesh castShadow>
              <sphereGeometry args={[0.28, 12, 12]} />
              <meshStandardMaterial color="#064e3b" roughness={0.85} />
            </mesh>
            <mesh position={[0, -0.1, -0.22]}>
              <boxGeometry args={[0.3, 0.12, 0.12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.9} />
            </mesh>
          </group>
        )}

        {classId === 'monk' && (
          <group position={[0, 0.1, 0]}>
            <mesh>
              <cylinderGeometry args={[0.265, 0.265, 0.09, 12]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#f59e0b"
                emissiveIntensity={0.4}
              />
            </mesh>
            <mesh position={[-0.08, -0.02, 0.28]} rotation={[0.4, 0, -0.2]}>
              <boxGeometry args={[0.06, 0.26, 0.03]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[0.08, -0.02, 0.28]} rotation={[0.4, 0, 0.2]}>
              <boxGeometry args={[0.06, 0.26, 0.03]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
          </group>
        )}

        {/* Silly Armor: Tin Foil Crown of Focus! */}
        {hasTinfoil && (
          <group position={[0, 0.34, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.24, 0.2, 0.18, 7]} />
              <meshStandardMaterial
                color="#e2e8f0"
                metalness={0.95}
                roughness={0.18}
                flatShading
              />
            </mesh>
            <mesh position={[0, 0.16, 0]} castShadow>
              <coneGeometry args={[0.14, 0.24, 5]} />
              <meshStandardMaterial
                color="#f8fafc"
                metalness={0.95}
                roughness={0.15}
                flatShading
              />
            </mesh>
          </group>
        )}
      </group>

      {/* Torso */}
      <mesh position={[0, 1.12, 0]} castShadow>
        <capsuleGeometry args={[0.28, 0.44, 6, 10]} />
        <meshStandardMaterial color={torsoColor} roughness={0.7} />
      </mesh>

      {/* Pauldrons / Bathrobe Collar */}
      {hasBathrobe ? (
        <group position={[0, 1.44, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.3, 0.1, 8, 14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.95} />
          </mesh>
          <mesh position={[0, -0.58, 0]} castShadow>
            <cylinderGeometry args={[0.31, 0.31, 0.1, 12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.9} />
          </mesh>
        </group>
      ) : (
        <>
          <mesh position={[-0.34, 1.42, 0]} castShadow>
            <sphereGeometry args={[0.14, 8, 8]} />
            <meshStandardMaterial
              color={def.accentColor}
              metalness={classId === 'paladin' ? 0.8 : 0.2}
              roughness={0.45}
            />
          </mesh>
          <mesh position={[0.34, 1.42, 0]} castShadow>
            <sphereGeometry args={[0.14, 8, 8]} />
            <meshStandardMaterial
              color={def.accentColor}
              metalness={classId === 'paladin' ? 0.8 : 0.2}
              roughness={0.45}
            />
          </mesh>
        </>
      )}

      {/* Silly Armor: Dad Jeans Belt & Brass Buckle! */}
      {hasDadJeans && (
        <group position={[0, 0.8, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.3, 0.3, 0.12, 12]} />
            <meshStandardMaterial color="#78350f" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0, -0.29]}>
            <boxGeometry args={[0.16, 0.13, 0.06]} />
            <meshStandardMaterial
              color="#fbbf24"
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
        </group>
      )}

      {/* Left Arm + Live Left-Hand Weapon */}
      <group ref={leftArmRef} position={[-0.38, 1.38, 0]}>
        <mesh position={[0, -0.32, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.07, 0.62, 8]} />
          <meshStandardMaterial color={def.skinColor} roughness={0.7} />
        </mesh>
        <WeaponMesh3D weaponId={leftWeapon} hand="left" />
      </group>

      {/* Right Arm + Live Right-Hand Weapon */}
      <group ref={rightArmRef} position={[0.38, 1.38, 0]}>
        <mesh position={[0, -0.32, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.07, 0.62, 8]} />
          <meshStandardMaterial color={def.skinColor} roughness={0.7} />
        </mesh>
        <WeaponMesh3D weaponId={rightWeapon} hand="right" />
      </group>

      {/* Left Leg (feet strictly at Y = 0) */}
      <group ref={leftLegRef} position={[-0.15, 0.72, 0]}>
        <mesh position={[0, -0.33, 0]} castShadow>
          <cylinderGeometry args={[0.095, 0.085, 0.64, 8]} />
          <meshStandardMaterial color={pantsColor} roughness={0.85} />
        </mesh>
        {hasSocksSandals ? (
          <>
            <mesh position={[0, -0.58, -0.04]} castShadow>
              <boxGeometry args={[0.17, 0.16, 0.28]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.9} />
            </mesh>
            <mesh position={[0, -0.68, -0.06]} castShadow>
              <boxGeometry args={[0.19, 0.08, 0.34]} />
              <meshStandardMaterial color="#78350f" roughness={0.8} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, -0.66, -0.08]} castShadow>
            <boxGeometry args={[0.18, 0.12, 0.32]} />
            <meshStandardMaterial color="#292524" roughness={0.8} />
          </mesh>
        )}
      </group>

      {/* Right Leg (feet strictly at Y = 0) */}
      <group ref={rightLegRef} position={[0.15, 0.72, 0]}>
        <mesh position={[0, -0.33, 0]} castShadow>
          <cylinderGeometry args={[0.095, 0.085, 0.64, 8]} />
          <meshStandardMaterial color={pantsColor} roughness={0.85} />
        </mesh>
        {hasSocksSandals ? (
          <>
            <mesh position={[0, -0.58, -0.04]} castShadow>
              <boxGeometry args={[0.17, 0.16, 0.28]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.9} />
            </mesh>
            <mesh position={[0, -0.68, -0.06]} castShadow>
              <boxGeometry args={[0.19, 0.08, 0.34]} />
              <meshStandardMaterial color="#78350f" roughness={0.8} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, -0.66, -0.08]} castShadow>
            <boxGeometry args={[0.18, 0.12, 0.32]} />
            <meshStandardMaterial color="#292524" roughness={0.8} />
          </mesh>
        )}
      </group>
    </group>
  );
}

const _squirePos = new THREE.Vector3();

/** Quirky AI Ally Squire companion (Sir Bumbles). Facing -Z, grounded at Y = 0. */
export function SquireAllyMesh3D({upgraded}: {upgraded: boolean}) {
  const rootRef = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const swordArm = useRef<THREE.Group>(null);
  const motion = useRef({x: 0, z: 0, walk: 0, phase: 0, init: false});

  useFrame(({clock}, rawDt) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(rawDt, 0.1);
    const m = motion.current;
    // Walk only while actually moving: measure how far the squire went this frame.
    // Jumps of several metres are respawns or the intro hiding him, not steps.
    if (rootRef.current && dt > 0) {
      rootRef.current.getWorldPosition(_squirePos);
      const moved = m.init ? Math.hypot(_squirePos.x - m.x, _squirePos.z - m.z) : 0;
      m.init = true;
      m.x = _squirePos.x;
      m.z = _squirePos.z;
      const moving = moved / dt > 0.6 && moved < 3;
      m.walk += ((moving ? 1 : 0) - m.walk) * Math.min(1, dt * 8);
      m.phase += dt * 11 * (0.35 + 0.65 * m.walk);
    }
    if (leftLeg.current && rightLeg.current) {
      leftLeg.current.rotation.x = Math.sin(m.phase) * 0.45 * m.walk;
      rightLeg.current.rotation.x = Math.sin(m.phase + Math.PI) * 0.45 * m.walk;
    }
    if (swordArm.current) {
      // Swings with the stride; a slow, small sway when standing still.
      swordArm.current.rotation.x = -0.3 + Math.sin(m.phase * 0.82) * 0.6 * m.walk + Math.sin(t * 1.6) * 0.05 * (1 - m.walk);
    }
  });

  const armorCol = upgraded ? '#facc15' : '#94a3b8';
  const tunicCol = upgraded ? '#0284c7' : '#2563eb';

  
  return (
    <group ref={rootRef} scale={[0.88, 0.88, 0.88]}>
      {/* Oversized Bucket Helm */}
      <group position={[0, 1.68, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.27, 0.29, 0.38, 10]} />
          <meshStandardMaterial
            color={armorCol}
            metalness={0.8}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.02, -0.27]}>
          <boxGeometry args={[0.3, 0.06, 0.05]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        {/* Plume */}
        <mesh position={[0, 0.28, 0.02]}>
          <coneGeometry args={[0.09, 0.28, 6]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={0.4}
          />
        </mesh>
      </group>
      {/* Torso */}
      <mesh position={[0, 1.08, 0]} castShadow>
        <capsuleGeometry args={[0.25, 0.42, 4, 8]} />
        <meshStandardMaterial color={tunicCol} roughness={0.6} />
      </mesh>
      {/* Round Shield on Left Arm */}
      <group position={[-0.36, 1.15, -0.14]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.3, 0.06, 10]} />
          <meshStandardMaterial
            color={armorCol}
            metalness={0.75}
            roughness={0.3}
          />
        </mesh>
      </group>
      {/* Sword Arm */}
      <group ref={swordArm} position={[0.34, 1.32, 0]}>
        <mesh position={[0, -0.28, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.06, 0.56, 6]} />
          <meshStandardMaterial color={armorCol} metalness={0.7} />
        </mesh>
        <WeaponMesh3D
          weaponId={upgraded ? 'sun_mace' : 'battle_axe'}
          hand="right"
        />
      </group>
      {/* Legs */}
      <group ref={leftLeg} position={[-0.14, 0.68, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.07, 0.68, 6]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.14, 0.68, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.07, 0.68, 6]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      </group>
    </group>
  );
}

/** Rattlebone Skeleton enemy. Facing -Z, feet at Y = 0. */
export function SkeletonMesh3D({seed = 0}: {seed?: number}) {
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + seed;
    if (leftLeg.current && rightLeg.current) {
      leftLeg.current.rotation.x = Math.sin(t * 10) * 0.55;
      rightLeg.current.rotation.x = Math.sin(t * 10 + Math.PI) * 0.55;
    }
    if (rightArm.current) {
      rightArm.current.rotation.x = -0.4 + Math.sin(t * 8) * 0.55;
    }
  });

  return (
    <group>
      {/* Skull */}
      <group position={[0, 1.66, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.22, 10, 10]} />
          <meshStandardMaterial color="#f5f5f4" roughness={0.7} />
        </mesh>
        <mesh position={[-0.08, 0.02, -0.19]}>
          <sphereGeometry args={[0.045, 6, 6]} />
          <meshStandardMaterial
            color="#ef4444"
            emissive="#ef4444"
            emissiveIntensity={1.6}
          />
        </mesh>
        <mesh position={[0.08, 0.02, -0.19]}>
          <sphereGeometry args={[0.045, 6, 6]} />
          <meshStandardMaterial
            color="#ef4444"
            emissive="#ef4444"
            emissiveIntensity={1.6}
          />
        </mesh>
      </group>
      {/* Spine & Ribs */}
      <mesh position={[0, 1.08, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.07, 0.72, 6]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.24, 0]} castShadow>
        <boxGeometry args={[0.42, 0.1, 0.22]} />
        <meshStandardMaterial color="#f5f5f4" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.06, 0]} castShadow>
        <boxGeometry args={[0.36, 0.08, 0.2]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.75} />
      </mesh>
      {/* Shield Left */}
      <mesh
        position={[-0.34, 1.12, -0.1]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow>
        <cylinderGeometry args={[0.26, 0.26, 0.06, 8]} />
        <meshStandardMaterial color="#78350f" roughness={0.9} />
      </mesh>
      {/* Sword Right */}
      <group ref={rightArm} position={[0.32, 1.32, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.04, 0.52, 6]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
        <mesh
          position={[0, -0.58, -0.28]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow>
          <boxGeometry args={[0.06, 0.72, 0.12]} />
          <meshStandardMaterial
            color="#94a3b8"
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
      </group>
      {/* Bony Legs */}
      <group ref={leftLeg} position={[-0.14, 0.7, 0]}>
        <mesh position={[0, -0.35, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.045, 0.7, 6]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.14, 0.7, 0]}>
        <mesh position={[0, -0.35, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.045, 0.7, 6]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
      </group>
    </group>
  );
}

/** Mischievous Goblin / Goblin Brute enemy. Facing -Z, feet at Y = 0. */
export function GoblinMesh3D({
  brute = false,
  seed = 0,
}: {
  brute?: boolean;
  seed?: number;
}) {
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + seed;
    const speed = brute ? 8 : 15;
    if (leftLeg.current && rightLeg.current) {
      leftLeg.current.rotation.x = Math.sin(t * speed) * 0.65;
      rightLeg.current.rotation.x = Math.sin(t * speed + Math.PI) * 0.65;
    }
    if (rightArm.current) {
      rightArm.current.rotation.x = -0.35 + Math.sin(t * speed) * 0.7;
    }
  });

  const s = brute ? 1.35 : 0.78;
  const skin = brute ? '#3f6212' : '#4d7c0f';

  return (
    <group scale={[s, s, s]}>
      {/* Head + Pointy Ears */}
      <group position={[0, 1.32, -0.05]}>
        <mesh castShadow>
          <sphereGeometry args={[0.25, 10, 10]} />
          <meshStandardMaterial color={skin} roughness={0.75} />
        </mesh>
        <mesh
          position={[-0.28, 0.06, 0]}
          rotation={[0, 0, 1.15]}
          castShadow>
          <coneGeometry args={[0.08, 0.32, 5]} />
          <meshStandardMaterial color={skin} roughness={0.75} />
        </mesh>
        <mesh
          position={[0.28, 0.06, 0]}
          rotation={[0, 0, -1.15]}
          castShadow>
          <coneGeometry args={[0.08, 0.32, 5]} />
          <meshStandardMaterial color={skin} roughness={0.75} />
        </mesh>
        <mesh position={[-0.08, 0.04, -0.22]}>
          <sphereGeometry args={[0.042, 6, 6]} />
          <meshStandardMaterial
            color="#facc15"
            emissive="#facc15"
            emissiveIntensity={1.5}
          />
        </mesh>
        <mesh position={[0.08, 0.04, -0.22]}>
          <sphereGeometry args={[0.042, 6, 6]} />
          <meshStandardMaterial
            color="#facc15"
            emissive="#facc15"
            emissiveIntensity={1.5}
          />
        </mesh>
      </group>
      {/* Hunched Torso */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <capsuleGeometry args={[0.24, 0.34, 4, 8]} />
        <meshStandardMaterial
          color={brute ? '#7c2d12' : '#854d0e'}
          roughness={0.85}
        />
      </mesh>
      {/* Weapon Arm */}
      <group ref={rightArm} position={[0.3, 1.02, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.055, 0.44, 6]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <mesh
          position={[0, -0.46, -0.22]}
          rotation={[Math.PI * 0.45, 0, 0]}
          castShadow>
          <cylinderGeometry
            args={[brute ? 0.14 : 0.06, 0.04, brute ? 0.85 : 0.5, 7]}
          />
          <meshStandardMaterial color="#78350f" roughness={0.9} />
        </mesh>
      </group>
      {/* Legs */}
      <group ref={leftLeg} position={[-0.13, 0.52, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.06, 0.52, 6]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.13, 0.52, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.06, 0.52, 6]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      </group>
    </group>
  );
}

/** Towering Articulated 3D Giant Ember Dragon Boss (Ignis Rex). Facing -Z, grounded at Y = 0. */
export function DragonBossMesh3D() {
  const leftWing = useRef<THREE.Group>(null);
  const rightWing = useRef<THREE.Group>(null);
  const headGroup = useRef<THREE.Group>(null);
  const tailGroup = useRef<THREE.Group>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const flap = Math.sin(t * 4.5) * 0.48;
    if (leftWing.current) leftWing.current.rotation.z = 0.25 + flap;
    if (rightWing.current) rightWing.current.rotation.z = -0.25 - flap;
    if (headGroup.current) {
      headGroup.current.rotation.x = Math.sin(t * 2.4) * 0.12;
      headGroup.current.rotation.y = Math.sin(t * 1.8) * 0.18;
    }
    if (tailGroup.current) {
      tailGroup.current.rotation.y = Math.sin(t * 3.2) * 0.35;
    }
  });

  return (
    <group>
      {/* Massive Scaled Body */}
      <mesh position={[0, 1.9, 0]} castShadow>
        <boxGeometry args={[2.1, 1.6, 3.2]} />
        <meshStandardMaterial color="#991b1b" roughness={0.65} />
      </mesh>
      {/* Armored Golden Belly */}
      <mesh position={[0, 1.25, -0.1]} castShadow>
        <boxGeometry args={[1.65, 0.45, 2.8]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.55} />
      </mesh>
      {/* Dorsal Spine Plates */}
      {[-1.0, -0.3, 0.4, 1.1].map((zOff, idx) => (
        <mesh key={idx} position={[0, 2.95, zOff]} castShadow>
          <coneGeometry args={[0.24, 0.65, 5]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f97316"
            emissiveIntensity={0.4}
          />
        </mesh>
      ))}
      {/* Neck & Horned Head facing -Z */}
      <group ref={headGroup} position={[0, 2.55, -1.65]}>
        <mesh position={[0, 0.45, -0.5]} rotation={[-0.35, 0, 0]} castShadow>
          <cylinderGeometry args={[0.52, 0.72, 1.5, 8]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.6} />
        </mesh>
        {/* Snout */}
        <mesh position={[0, 0.85, -1.35]} castShadow>
          <boxGeometry args={[1.05, 0.75, 1.45]} />
          <meshStandardMaterial color="#991b1b" roughness={0.6} />
        </mesh>
        {/* Glowing Ember Mouth */}
        <mesh position={[0, 0.56, -1.85]}>
          <boxGeometry args={[0.78, 0.22, 0.55]} />
          <meshStandardMaterial
            color="#fb923c"
            emissive="#f97316"
            emissiveIntensity={2.2}
          />
        </mesh>
        {/* Glowing Dragon Eyes */}
        <mesh position={[-0.45, 1.05, -1.55]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#fde047"
            emissiveIntensity={2.0}
          />
        </mesh>
        <mesh position={[0.45, 1.05, -1.55]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#fde047"
            emissiveIntensity={2.0}
          />
        </mesh>
        {/* Swept Horns */}
        <mesh
          position={[-0.48, 1.42, -0.82]}
          rotation={[0.6, 0, 0.35]}
          castShadow>
          <coneGeometry args={[0.16, 1.05, 6]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.5} />
        </mesh>
        <mesh
          position={[0.48, 1.42, -0.82]}
          rotation={[0.6, 0, -0.35]}
          castShadow>
          <coneGeometry args={[0.16, 1.05, 6]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.5} />
        </mesh>
      </group>

      {/* Left Wing */}
      <group ref={leftWing} position={[-1.05, 2.55, -0.2]}>
        <mesh position={[-1.55, 0.25, 0.2]} rotation={[0.1, 0.15, 0.1]} castShadow>
          <boxGeometry args={[3.1, 0.12, 1.9]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.75} />
        </mesh>
        <mesh position={[-1.55, 0.32, -0.68]} castShadow>
          <boxGeometry args={[3.15, 0.18, 0.22]} />
          <meshStandardMaterial color="#450a0a" roughness={0.7} />
        </mesh>
      </group>

      {/* Right Wing */}
      <group ref={rightWing} position={[1.05, 2.55, -0.2]}>
        <mesh position={[1.55, 0.25, 0.2]} rotation={[0.1, -0.15, -0.1]} castShadow>
          <boxGeometry args={[3.1, 0.12, 1.9]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.75} />
        </mesh>
        <mesh position={[1.55, 0.32, -0.68]} castShadow>
          <boxGeometry args={[3.15, 0.18, 0.22]} />
          <meshStandardMaterial color="#450a0a" roughness={0.7} />
        </mesh>
      </group>

      {/* Swishing Spiked Tail (+Z) */}
      <group ref={tailGroup} position={[0, 1.5, 1.65]}>
        <mesh position={[0, -0.15, 1.1]} rotation={[-0.2, 0, 0]} castShadow>
          <coneGeometry args={[0.55, 2.5, 7]} />
          <meshStandardMaterial color="#991b1b" roughness={0.65} />
        </mesh>
      </group>

      {/* Four Sturdy Legs grounded cleanly at Y = 0 */}
      {[
        [-0.9, -1.0],
        [0.9, -1.0],
        [-0.9, 1.0],
        [0.9, 1.0],
      ].map(([lx, lz], idx) => (
        <group key={idx} position={[lx, 0, lz]}>
          <mesh position={[0, 0.65, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.26, 1.3, 8]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.14, -0.15]} castShadow>
            <boxGeometry args={[0.52, 0.28, 0.65]} />
            <meshStandardMaterial color="#450a0a" roughness={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
