"use client";

import React, { Component, Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ModelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Esculpe a cavidade côncava real no miolo da face interna (-X) da sola,
 * convertendo os atributos para Float32 limpo para evitar corrupção em buffers quantizados/meshopt.
 */
function carveInnerSoleCavity(origGeometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const geom = origGeometry.clone();
  const origPosAttr = geom.getAttribute("position");
  const origNormAttr = geom.getAttribute("normal");
  if (!origPosAttr || !origNormAttr) return geom;

  const count = origPosAttr.count;
  const floatPos = new Float32Array(count * 3);
  const origNx = new Float32Array(count);
  const origNy = new Float32Array(count);
  const origNz = new Float32Array(count);

  let yMin = Infinity;
  let yMax = -Infinity;
  let zMin = Infinity;
  let zMax = -Infinity;
  let xMaxGlobal = -Infinity;

  for (let i = 0; i < count; i++) {
    const x = origPosAttr.getX(i);
    const y = origPosAttr.getY(i);
    const z = origPosAttr.getZ(i);
    const nx = origNormAttr.getX(i);
    const ny = origNormAttr.getY(i);
    const nz = origNormAttr.getZ(i);

    floatPos[i * 3] = Number.isFinite(x) ? x : 0;
    floatPos[i * 3 + 1] = Number.isFinite(y) ? y : 0;
    floatPos[i * 3 + 2] = Number.isFinite(z) ? z : 0;
    origNx[i] = Number.isFinite(nx) ? nx : 0;
    origNy[i] = Number.isFinite(ny) ? ny : 0;
    origNz[i] = Number.isFinite(nz) ? nz : 1;

    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
    if (z < zMin) zMin = z;
    if (z > zMax) zMax = z;
    if (x > xMaxGlobal) xMaxGlobal = x;
  }

  // Substitui position por Float32 limpo e remove normal/tangent antigos (Int8/quantizados)
  geom.setAttribute("position", new THREE.BufferAttribute(floatPos, 3));
  geom.deleteAttribute("normal");
  if (geom.getAttribute("tangent")) {
    geom.deleteAttribute("tangent");
  }

  const ySpan = yMax - yMin;
  if (ySpan <= 0 || !Number.isFinite(ySpan)) {
    geom.computeVertexNormals();
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
    return geom;
  }

  const NUM_SLICES = 64;
  const sliceMinZ = new Float32Array(NUM_SLICES).fill(Infinity);
  const sliceMaxZ = new Float32Array(NUM_SLICES).fill(-Infinity);
  const sliceMaxX = new Float32Array(NUM_SLICES).fill(-Infinity);

  // 1. Mapeia por fatias ao longo de Y os limites de largura (Z) e o plano do solado (+X)
  for (let i = 0; i < count; i++) {
    const x = floatPos[i * 3];
    const y = floatPos[i * 3 + 1];
    const z = floatPos[i * 3 + 2];

    const tY = Math.max(0, Math.min(1, (y - yMin) / ySpan));
    const s = Math.min(NUM_SLICES - 1, Math.round(tY * (NUM_SLICES - 1)));

    if (z < sliceMinZ[s]) sliceMinZ[s] = z;
    if (z > sliceMaxZ[s]) sliceMaxZ[s] = z;
    if (x > sliceMaxX[s]) sliceMaxX[s] = x;
  }

  for (let s = 0; s < NUM_SLICES; s++) {
    if (!Number.isFinite(sliceMinZ[s]) || !Number.isFinite(sliceMaxZ[s])) {
      sliceMinZ[s] = zMin;
      sliceMaxZ[s] = zMax;
    }
    if (!Number.isFinite(sliceMaxX[s])) {
      sliceMaxX[s] = xMaxGlobal;
    }
  }

  const MIN_SAFE_THICKNESS = 0.032; // espessura mínima acima do solado caramelo
  const CARVE_RATIO = 0.6; // afunda ~60% da espessura local no miolo interno

  // 2. Desloca suavemente o miolo da face interna (-X) em direção ao interior (+X)
  for (let i = 0; i < count; i++) {
    const nx = origNx[i];
    // Só atua na face interna (-X), preservando 100% o solado caramelo (+X)
    if (nx >= -0.06) continue;

    const x = floatPos[i * 3];
    const y = floatPos[i * 3 + 1];
    const z = floatPos[i * 3 + 2];

    const tY = Math.max(0, Math.min(1, (y - yMin) / ySpan));
    if (tY <= 0.04 || tY >= 0.96) continue;

    const fSlice = Math.max(0, Math.min(NUM_SLICES - 1, tY * (NUM_SLICES - 1)));
    const s0 = Math.floor(fSlice);
    const s1 = Math.min(NUM_SLICES - 1, s0 + 1);
    const alpha = fSlice - s0;

    const minZ = sliceMinZ[s0] * (1 - alpha) + sliceMinZ[s1] * alpha;
    const maxZ = sliceMaxZ[s0] * (1 - alpha) + sliceMaxZ[s1] * alpha;
    const soleSurfaceX = sliceMaxX[s0] * (1 - alpha) + sliceMaxX[s1] * alpha;

    const halfW = (maxZ - minZ) * 0.5;
    if (halfW <= 0.01) continue;
    const midZ = (minZ + maxZ) * 0.5;

    const dEdge = Math.max(0, 1 - Math.abs(z - midZ) / halfW);
    const dEnd = Math.min(tY, 1 - tY) * 2;
    const normalMask = smoothstep(-0.06, -0.42, nx);

    const bowl =
      smoothstep(0.14, 0.42, dEdge) *
      smoothstep(0.06, 0.22, dEnd) *
      normalMask;

    if (bowl <= 0.0001) continue;

    const localThickness = Math.max(0, soleSurfaceX - x);
    const maxAllowedX = soleSurfaceX - MIN_SAFE_THICKNESS;
    if (x >= maxAllowedX) continue;

    const targetX = Math.min(maxAllowedX, x + bowl * CARVE_RATIO * localThickness);
    if (Number.isFinite(targetX)) {
      floatPos[i * 3] = targetX;
    }
  }

  geom.getAttribute("position").needsUpdate = true;
  geom.computeVertexNormals();

  // Garante que nenhuma normal fique zerada ou NaN (triângulos degenerados / vértices soltos)
  const normOut = geom.getAttribute("normal");
  if (normOut) {
    for (let i = 0; i < count; i++) {
      const nx = normOut.getX(i);
      const ny = normOut.getY(i);
      const nz = normOut.getZ(i);
      if (
        !Number.isFinite(nx) ||
        !Number.isFinite(ny) ||
        !Number.isFinite(nz) ||
        nx * nx + ny * ny + nz * nz < 1e-8
      ) {
        normOut.setXYZ(i, origNx[i], origNy[i], origNz[i]);
      }
    }
    normOut.needsUpdate = true;
  }

  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

function SolaGLB() {
  const { scene } = useGLTF("/models/sola.glb", false, false, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });
  const groupRef = useRef<THREE.Group>(null);

  const { normalizedScene, clonedGeometries } = useMemo(() => {
    const clone = scene.clone(true);
    const geometriesToDispose: THREE.BufferGeometry[] = [];

    // Clona e escava a cavidade interna sem mutar o cache do useGLTF
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const carvedGeo = carveInnerSoleCavity(mesh.geometry);
        mesh.geometry = carvedGeo;
        geometriesToDispose.push(carvedGeo);

        // Preserva integralmente os materiais e texturas originais do GLB
        const adjustEnv = (mat: THREE.Material) => {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.envMapIntensity = 0.85;
            mat.needsUpdate = true;
          }
        };

        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(adjustEnv);
        } else if (mesh.material) {
          adjustEnv(mesh.material);
        }
      }
    });

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 1.45 / maxDim;

    clone.scale.setScalar(scale);
    clone.position.copy(center).multiplyScalar(-scale);

    return { normalizedScene: clone, clonedGeometries: geometriesToDispose };
  }, [scene]);

  useEffect(() => {
    return () => {
      for (const geo of clonedGeometries) {
        geo.dispose();
      }
    };
  }, [clonedGeometries]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    groupRef.current.rotation.y += delta * 0.42;
    groupRef.current.position.y = Math.sin(t * 1.15) * 0.03;
    groupRef.current.rotation.x = 0.12 + Math.sin(t * 0.7) * 0.015;
    groupRef.current.rotation.z = -0.07 + Math.cos(t * 0.55) * 0.015;
  });

  return (
    <group ref={groupRef}>
      <primitive object={normalizedScene} />
    </group>
  );
}

export default function Sola3D() {
  return (
    <div className="relative h-full w-full select-none bg-transparent">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.15, 3.25], fov: 36 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
      >
        {/* Iluminação neutra de estúdio limpa sobre o fundo branco quadriculado */}
        <ambientLight intensity={0.85} color="#ffffff" />
        <hemisphereLight args={["#ffffff", "#e5e5e5", 0.75]} />

        {/* Key light branca neutra */}
        <directionalLight
          position={[3.5, 2.5, 4.0]}
          intensity={1.6}
          color="#ffffff"
        />

        {/* Fill light branca neutra */}
        <directionalLight
          position={[-3.5, 1.0, 3.0]}
          intensity={0.9}
          color="#ffffff"
        />

        {/* Back light branca neutra para iluminar igualmente o verso ao girar */}
        <directionalLight
          position={[0, 1.5, -4.0]}
          intensity={1.1}
          color="#ffffff"
        />

        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#ffffff"
            position={[3.5, 3.0, 3.5]}
            scale={[6, 4, 1]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            color="#ffffff"
            position={[-3.5, 1.5, 2.5]}
            scale={[6, 4, 1]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.2}
            color="#ffffff"
            position={[0, 2.0, -4.0]}
            scale={[6, 4, 1]}
            target={[0, 0, 0]}
          />
        </Environment>

        <ModelErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SolaGLB />
          </Suspense>
        </ModelErrorBoundary>

        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.05}
        />
      </Canvas>
    </div>
  );
}
