"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Sparkles } from "@react-three/drei";
import type { Mesh, Group } from "three";

function Sun() {
  const mesh = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (mesh.current) mesh.current.rotation.y += delta * 0.15;
  });
  return (
    <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.8}>
      <mesh ref={mesh}>
        <sphereGeometry args={[1.35, 64, 64]} />
        <MeshDistortMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={0.55}
          roughness={0.25}
          distort={0.25}
          speed={1.6}
        />
      </mesh>
      {/* halo */}
      <mesh scale={1.5}>
        <sphereGeometry args={[1.35, 32, 32]} />
        <meshBasicMaterial color="#fde68a" transparent opacity={0.12} />
      </mesh>
    </Float>
  );
}

function OrbitRing({ radius, speed }: { radius: number; speed: number }) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.z += delta * speed;
  });
  return (
    <group ref={group} rotation={[Math.PI / 2.6, 0, 0]}>
      <mesh>
        <torusGeometry args={[radius, 0.008, 8, 128]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={0.35} />
      </mesh>
      <mesh position={[radius, 0, 0]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color="#0284c7" />
      </mesh>
    </group>
  );
}

export default function SolarScene() {
  return (
    <Canvas
      camera={{ position: [0, 0.4, 5.2], fov: 45 }}
      gl={{ alpha: true, antialias: true }}
      style={{ background: "transparent" }}
    >
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 6, 4]} intensity={1.4} />
      <Sun />
      <OrbitRing radius={2.2} speed={0.25} />
      <OrbitRing radius={2.9} speed={-0.16} />
      <Sparkles
        count={90}
        scale={[9, 5, 4]}
        size={2.2}
        speed={0.35}
        color="#f59e0b"
        opacity={0.6}
      />
    </Canvas>
  );
}
