import { useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Clouds, Cloud } from '@react-three/drei';
import * as THREE from 'three';
import { getWeatherType } from '@/hooks/useWeather';
import { useSunPosition } from '@/hooks/useSunPosition';

interface ParticleSceneProps {
  weatherCode: number;
  snowThreshold: number; // New prop
  useMesh?: boolean;
}

// ... (getMountainHeight function remains same)

// Mountain Mesh Component
function MountainMesh({ isNight, snowThreshold }: { isNight?: boolean; snowThreshold: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const segments = 128;
  const size = 40;
  
  const { geometry, colors } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2); // Lay flat
    
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    // snowThreshold is passed in prop now
    
    const snowColorArr = isNight ? [0.81, 0.85, 0.88] : [1, 1, 1]; // #d0d9e1 vs #ffffff
    const baseColorArr = isNight ? [0.17, 0.20, 0.21] : [0.29, 0.30, 0.41]; // #2d3436 vs #4a4e69

    const c1 = new THREE.Color().fromArray(baseColorArr);
    const c2 = new THREE.Color().fromArray(snowColorArr);
    const tempColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = getMountainHeight(x, z);
      
      // We subtract 5 to match particle scene offset (y - 5)
      pos.setY(i, h - 5);
      
      // Color based on height with soft edge
      // Smoothstep for soft transition around threshold
      // transition range of 1.0 unit
      const edge = 0.5;
      const t = THREE.MathUtils.smoothstep(h, snowThreshold - edge, snowThreshold + edge);
      
      tempColor.lerpColors(c1, c2, t);
      
      colors[i * 3] = tempColor.r;
      colors[i * 3 + 1] = tempColor.g;
      colors[i * 3 + 2] = tempColor.b;
    }
    
    geo.computeVertexNormals();
    return { geometry: geo, colors };
  }, [isNight, snowThreshold]);

  return (
    <mesh ref={meshRef} geometry={geometry} receiveShadow castShadow>
      <bufferAttribute
        attach="geometry-attributes-color"
        args={[colors, 3]}
      />
      <meshPhongMaterial 
        vertexColors 
        shininess={10} 
        emissive={isNight ? 0x050510 : 0x000000}
      />
    </mesh>
  );
}

// Mountain Mesh (Flat Shaded / Low Poly) Component
function MountainMeshFlat({ isNight, snowThreshold }: { isNight?: boolean; snowThreshold: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const segments = 64; // Lower segments for a more "mesh" look
  const size = 40;
  
  const { geometry, colors } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);
    
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    
    // Adjusted colors for MUCH better wireframe visibility
    const snowColorArr = isNight ? [0.8, 0.9, 1.0] : [1, 1, 1]; // Bright white/blue
    const baseColorArr = isNight ? [0.01, 0.01, 0.05] : [0.05, 0.05, 0.1]; // Nearly black

    const c1 = new THREE.Color().fromArray(baseColorArr);
    const c2 = new THREE.Color().fromArray(snowColorArr);
    const tempColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = getMountainHeight(x, z);
      pos.setY(i, h - 5);
      
      // Soft edge
      const edge = 0.5;
      const t = THREE.MathUtils.smoothstep(h, snowThreshold - edge, snowThreshold + edge);
      
      tempColor.lerpColors(c1, c2, t);
      
      colors[i * 3] = tempColor.r;
      colors[i * 3 + 1] = tempColor.g;
      colors[i * 3 + 2] = tempColor.b;
    }
    
    return { geometry: geo, colors };
  }, [isNight, snowThreshold]);

  return (
    <group ref={meshRef}>
      {/* The wireframe lines */}
      <mesh geometry={geometry}>
        <bufferAttribute
          attach="geometry-attributes-color"
          args={[colors, 3]}
        />
        <meshBasicMaterial 
          vertexColors 
          wireframe 
          transparent 
          opacity={isNight ? 0.5 : 0.8}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

// ... (WaterParticles, VolumetricClouds, WeatherParticles, AmbientParticles, CameraController remain same)

// Scene Content
function SceneContent({ weatherCode, snowThreshold, useMesh }: { weatherCode: number; snowThreshold: number; useMesh?: boolean }) {
  const sun = useSunPosition();
  
  // Background and fog colors based on time of day
  const bgColor = useMemo(() => {
    if (sun.isNight) return '#0a0a23'; // Night: Dark navy
    
    // Check for Golden Hour (elevation is low but > 0)
    // In useSunPosition, elevation < 0.2 is warm orange
    // sun.position[1] is Y (elevation) * 100
    const y = sun.position[1];
    if (y > 0 && y < 20) return '#ff9e22'; // Golden Hour: Warm orange
    
    return '#87CEEB'; // Clear/Sunny Day: Sky blue
  }, [sun.isNight, sun.position]);

  return (
    <>
      <CameraController />
      
      {/* Lighting */}
      <ambientLight intensity={sun.ambientIntensity} />
      <directionalLight 
        position={sun.position} 
        intensity={sun.intensity} 
        color={sun.color}
        castShadow
      />
      
      {/* Mountain - Mesh or Flat Mesh */}
      {useMesh ? (
        <MountainMesh isNight={sun.isNight} snowThreshold={snowThreshold} />
      ) : (
        <MountainMeshFlat isNight={sun.isNight} snowThreshold={snowThreshold} />
      )}
      
      {/* Surrounding Land */}
      <LandMesh isNight={sun.isNight} />
      
      {/* Water - made of particles representing the 5 lakes */}
      <WaterParticles isNight={sun.isNight} />
      
      {/* Clouds - Volumetric */}
      <VolumetricClouds weatherCode={weatherCode} isNight={sun.isNight} />
      
      {/* Weather particles (rain/snow) */}
      <WeatherParticles weatherCode={weatherCode} isNight={sun.isNight} />
      
      {/* Ambient particles */}
      <AmbientParticles weatherCode={weatherCode} isNight={sun.isNight} />
      
      {/* Background gradient */}
      <color attach="background" args={[bgColor]} />
      
      {/* Fog for depth */}
      <fog attach="fog" args={[bgColor, 15, 50]} />
    </>
  );
}

// Main Particle Scene Component
export default function ParticleScene({ weatherCode, snowThreshold, useMesh }: ParticleSceneProps) {
  return (
    <div className="absolute inset-0">
      <Canvas
        camera={{ position: [0, 2, 25], fov: 60 }}
        gl={{ antialias: true, alpha: true }}
        shadows
      >
        <SceneContent weatherCode={weatherCode} snowThreshold={snowThreshold} useMesh={useMesh} />
      </Canvas>
    </div>
  );
}
