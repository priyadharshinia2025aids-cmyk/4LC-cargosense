import { useRef, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Grid, Box, Cylinder, Sphere } from '@react-three/drei';
import * as THREE from 'three';
import { useSimStore } from '../stores/appStore';
import Header from '../components/layout/Header';
import { ArrowLeft, ArrowRight } from 'lucide-react';

function statusColor(level: string): THREE.Color {
  if (level === 'critical') return new THREE.Color('#ef4444');
  if (level === 'warning') return new THREE.Color('#f59e0b');
  return new THREE.Color('#22c55e');
}

function loadCellColor(pct: number, imbalancePct: number, isHeavySide: boolean): THREE.Color {
  if (pct > 90 || (imbalancePct > 15 && isHeavySide)) return new THREE.Color('#ef4444');
  if (pct > 75 || (imbalancePct > 8 && isHeavySide)) return new THREE.Color('#f59e0b');
  return new THREE.Color('#22c55e');
}

interface TruckMeshProps {
  roll: number;
  pitch: number;
  loadCells: any[];
  riskLevel: string;
  speed: number;
  imbalancePct: number;
  heavySide: 'left' | 'right' | 'balanced';
  lateralShift: number;
}

function Wheel({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.x += delta * 5;
  });
  return (
    <group ref={ref} position={position}>
      <Cylinder args={[0.35, 0.35, 0.28, 24]} rotation={[0, 0, Math.PI / 2]}>
        <meshStandardMaterial color="#071a33" roughness={0.8} />
      </Cylinder>
      <Cylinder args={[0.25, 0.25, 0.3, 24]} rotation={[0, 0, Math.PI / 2]}>
        <meshStandardMaterial color="#38bdf8" metalness={0.8} roughness={0.25} />
      </Cylinder>
    </group>
  );
}

function CargoBox({
  targetPos,
  targetTiltZ,
  color,
  scale,
}: {
  targetPos: [number, number, number];
  targetTiltZ: number;
  color: THREE.Color;
  scale: [number, number, number];
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (!meshRef.current) return;
    meshRef.current.position.x = THREE.MathUtils.lerp(meshRef.current.position.x, targetPos[0], delta * 4);
    meshRef.current.position.y = THREE.MathUtils.lerp(meshRef.current.position.y, targetPos[1], delta * 4);
    meshRef.current.position.z = THREE.MathUtils.lerp(meshRef.current.position.z, targetPos[2], delta * 4);
    meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, targetTiltZ, delta * 4);
  });

  return (
    <Box ref={meshRef} position={targetPos} args={scale}>
      <meshStandardMaterial
        color={color}
        roughness={0.45}
        metalness={0.15}
        emissive={color}
        emissiveIntensity={0.22}
      />
    </Box>
  );
}

function TruckMesh({
  roll,
  pitch,
  loadCells,
  riskLevel,
  speed,
  imbalancePct,
  heavySide,
  lateralShift,
}: TruckMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const trailerRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      const biasTilt = heavySide === 'left' ? -imbalancePct * 0.18 : heavySide === 'right' ? imbalancePct * 0.18 : 0;
      const targetRoll = ((roll + biasTilt) * Math.PI) / 180 * 0.85;
      const targetPitch = (pitch * Math.PI) / 180 * 0.5;
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetRoll, delta * 3.5);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetPitch, delta * 3.5);
    }
    if (trailerRef.current && speed > 0) {
      trailerRef.current.position.y = Math.sin(Date.now() * 0.015) * 0.005;
    }
  });

  const lc = loadCells || [];
  const flPct = lc[0]?.percentage ?? 50;
  const frPct = lc[1]?.percentage ?? 50;
  const rlPct = lc[2]?.percentage ?? 50;
  const rrPct = lc[3]?.percentage ?? 50;

  const flColor = loadCellColor(flPct, imbalancePct, heavySide === 'left');
  const frColor = loadCellColor(frPct, imbalancePct, heavySide === 'right');
  const rlColor = loadCellColor(rlPct, imbalancePct, heavySide === 'left');
  const rrColor = loadCellColor(rrPct, imbalancePct, heavySide === 'right');
  const bodyColor = statusColor(riskLevel);

  const tiltDir = heavySide === 'left' ? -0.1 : heavySide === 'right' ? 0.1 : 0;
  const boxTilt = tiltDir * Math.min(imbalancePct / 12, 1.4);

  const flH = 0.4 + (flPct / 100) * 0.45;
  const frH = 0.4 + (frPct / 100) * 0.45;
  const rlH = 0.4 + (rlPct / 100) * 0.45;
  const rrH = 0.4 + (rrPct / 100) * 0.45;

  return (
    <group ref={groupRef}>
      {/* Open Flat-Bed Trailer with Transparent Safety Frame */}
      <group ref={trailerRef}>
        {/* Flatbed deck floor */}
        <Box args={[4.2, 0.16, 1.9]} position={[-0.45, -0.1, 0]}>
          <meshStandardMaterial color="#0c294d" roughness={0.55} metalness={0.4} />
        </Box>

        {/* Side & perimeter frame rails (open-cargo wireframe look) */}
        <Box args={[4.2, 0.06, 0.06]} position={[-0.45, 0.02, 0.92]}>
          <meshStandardMaterial color="#38bdf8" roughness={0.3} metalness={0.6} />
        </Box>
        <Box args={[4.2, 0.06, 0.06]} position={[-0.45, 0.02, -0.92]}>
          <meshStandardMaterial color="#38bdf8" roughness={0.3} metalness={0.6} />
        </Box>

        {/* Vertical open cage posts + transparent glass side panels */}
        {[-2.5, -1.1, 0.2, 1.6].map((x, i) => (
          <group key={i}>
            <Box args={[0.05, 0.95, 0.05]} position={[x, 0.45, 0.92]}>
              <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.7} />
            </Box>
            <Box args={[0.05, 0.95, 0.05]} position={[x, 0.45, -0.92]}>
              <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.7} />
            </Box>
            <Box args={[0.04, 0.04, 1.88]} position={[x, 0.92, 0]}>
              <meshStandardMaterial color="#7dd3fc" roughness={0.3} metalness={0.6} />
            </Box>
          </group>
        ))}

        {/* Top open rails */}
        <Box args={[4.15, 0.04, 0.04]} position={[-0.45, 0.92, 0.92]}>
          <meshStandardMaterial color={bodyColor} emissive={bodyColor} emissiveIntensity={0.25} />
        </Box>
        <Box args={[4.15, 0.04, 0.04]} position={[-0.45, 0.92, -0.92]}>
          <meshStandardMaterial color={bodyColor} emissive={bodyColor} emissiveIntensity={0.25} />
        </Box>

        {/* Subtle transparent acrylic side shields so interior cargo stays completely clear */}
        <Box args={[4.1, 0.85, 0.02]} position={[-0.45, 0.45, 0.92]}>
          <meshStandardMaterial color="#A4B5C4" transparent opacity={0.1} roughness={0.1} />
        </Box>
        <Box args={[4.1, 0.85, 0.02]} position={[-0.45, 0.45, -0.92]}>
          <meshStandardMaterial color="#A4B5C4" transparent opacity={0.1} roughness={0.1} />
        </Box>

        {/* Glowing Load Cell Pads (FL, FR, RL, RR) */}
        {[
          { pos: [0.85, -0.01, -0.45] as [number, number, number], color: flColor },
          { pos: [0.85, -0.01, 0.45] as [number, number, number], color: frColor },
          { pos: [-1.55, -0.01, -0.45] as [number, number, number], color: rlColor },
          { pos: [-1.55, -0.01, 0.45] as [number, number, number], color: rrColor },
        ].map((pad, idx) => (
          <Box key={idx} args={[1.45, 0.03, 0.72]} position={pad.pos}>
            <meshStandardMaterial
              color={pad.color}
              emissive={pad.color}
              emissiveIntensity={0.55}
              transparent
              opacity={0.75}
            />
          </Box>
        ))}

        {/* Visible Cargo Crates shifting & tilting with real load distribution */}
        <CargoBox
          targetPos={[0.85, flH / 2 + 0.02, -0.42 + lateralShift]}
          targetTiltZ={boxTilt}
          color={flColor}
          scale={[0.95, flH, 0.58]}
        />
        <CargoBox
          targetPos={[0.85, frH / 2 + 0.02, 0.42 + lateralShift]}
          targetTiltZ={boxTilt}
          color={frColor}
          scale={[0.95, frH, 0.58]}
        />
        <CargoBox
          targetPos={[-1.55, rlH / 2 + 0.02, -0.42 + lateralShift]}
          targetTiltZ={boxTilt}
          color={rlColor}
          scale={[0.95, rlH, 0.58]}
        />
        <CargoBox
          targetPos={[-1.55, rrH / 2 + 0.02, 0.42 + lateralShift]}
          targetTiltZ={boxTilt}
          color={rrColor}
          scale={[0.95, rrH, 0.58]}
        />
        <CargoBox
          targetPos={[-0.35, 0.28, lateralShift * 1.4]}
          targetTiltZ={boxTilt * 1.2}
          color={new THREE.Color('#38bdf8')}
          scale={[0.75, 0.48, 0.65]}
        />

        {/* CoG indicator */}
        <Sphere args={[0.1, 16, 16]} position={[-0.35, 0.68, lateralShift * 1.6]}>
          <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.9} />
        </Sphere>

        {/* Trailer wheels */}
        <Wheel position={[-2.0, -0.34, 1.0]} />
        <Wheel position={[-2.0, -0.34, -1.0]} />
        <Wheel position={[1.1, -0.34, 1.0]} />
        <Wheel position={[1.1, -0.34, -1.0]} />
      </group>

      {/* Cab */}
      <group position={[2.8, 0, 0]}>
        <Box args={[1.4, 1.2, 1.8]} position={[0, 0.3, 0]}>
          <meshStandardMaterial color="#0284c7" roughness={0.4} metalness={0.45} />
        </Box>
        {/* Cab roof highlight */}
        <Box args={[1.35, 0.1, 1.75]} position={[0, 0.94, 0]}>
          <meshStandardMaterial color="#7dd3fc" roughness={0.35} metalness={0.5} />
        </Box>
        {/* Windshield */}
        <Box args={[0.04, 0.7, 1.4]} position={[0.68, 0.4, 0]}>
          <meshStandardMaterial color="#071a33" roughness={0.1} metalness={0.2} transparent opacity={0.75} />
        </Box>
        {/* Headlights */}
        {[-0.5, 0.5].map((z, i) => (
          <Sphere key={i} args={[0.1, 8, 8]} position={[0.7, 0.05, z]}>
            <meshStandardMaterial color="#bae6fd" emissive="#7dd3fc" emissiveIntensity={speed > 0 ? 1.4 : 0.25} />
          </Sphere>
        ))}
        {/* Cab wheels */}
        <Wheel position={[0.5, -0.48, 1.0]} />
        <Wheel position={[0.5, -0.48, -1.0]} />
        {/* Exhaust stack */}
        <Cylinder args={[0.06, 0.06, 1.2, 8]} position={[0, 1.1, 0.7]}>
          <meshStandardMaterial color="#bae6fd" metalness={0.8} roughness={0.2} />
        </Cylinder>
      </group>

      {/* Ground shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.7, 0]}>
        <planeGeometry args={[8.5, 4]} />
        <meshStandardMaterial color="#030a18" transparent opacity={0.38} />
      </mesh>
    </group>
  );
}

function Scene(props: TruckMeshProps) {
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 10, 5]} intensity={1.6} castShadow />
      <pointLight position={[-5, 5, -5]} intensity={0.6} color="#38bdf8" />
      <pointLight position={[5, 2, 5]} intensity={0.45} color="#0284c7" />
      <Grid
        args={[20, 20]}
        position={[0, -0.72, 0]}
        cellColor="#0284c7"
        sectionColor="#38bdf8"
        cellSize={1}
        sectionSize={5}
        cellThickness={0.5}
        sectionThickness={0.8}
        fadeDistance={20}
        fadeStrength={1}
      />
      <TruckMesh {...props} />
      <OrbitControls makeDefault enablePan enableZoom enableRotate autoRotate={false} />
    </>
  );
}

export default function DigitalTwin() {
  const { vehicles, selectedVehicleId } = useSimStore();
  const vs = vehicles[selectedVehicleId] || Object.values(vehicles)[0];
  if (!vs) return null;
  const { imu, loadCells, risk, vehicle } = vs;

  const lc = loadCells || [];
  const totalLoad = lc.reduce((s: number, c: any) => s + c.weight, 0);
  const flW = lc[0]?.weight || 0;
  const frW = lc[1]?.weight || 0;
  const rlW = lc[2]?.weight || 0;
  const rrW = lc[3]?.weight || 0;
  const leftTotal = flW + rlW;
  const rightTotal = frW + rrW;
  const imbalancePct = leftTotal + rightTotal > 0 ? (Math.abs(leftTotal - rightTotal) / (leftTotal + rightTotal)) * 100 : 0;
  const heavySide: 'left' | 'right' | 'balanced' =
    imbalancePct <= 2 ? 'balanced' : leftTotal > rightTotal ? 'left' : 'right';
  const lateralShift = leftTotal + rightTotal > 0 ? ((rightTotal - leftTotal) / (leftTotal + rightTotal)) * 0.45 : 0;

  return (
    <div className="flex flex-col h-full">
      <Header title="Digital Twin" subtitle="Interactive 3D open-cargo lorry — real-time load shift & roll sync" />
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 gap-0">
        {/* 3D Canvas */}
        <div className="flex-1 relative bg-[#071a33]">
          <Canvas camera={{ position: [7.5, 4.2, 7.5], fov: 45 }} shadows>
            <Suspense fallback={null}>
              <Scene
                roll={imu.roll}
                pitch={imu.pitch}
                loadCells={lc}
                riskLevel={risk.level}
                speed={vehicle.speed}
                imbalancePct={imbalancePct}
                heavySide={heavySide}
                lateralShift={lateralShift}
              />
            </Suspense>
          </Canvas>

          {/* HUD overlay */}
          <div className="absolute top-4 left-4 glass rounded-xl p-3 space-y-1.5">
            {[
              { label: 'Roll', value: `${imu.roll.toFixed(1)}°`, color: Math.abs(imu.roll) > 15 ? '#ef4444' : '#0284c7' },
              { label: 'Pitch', value: `${imu.pitch.toFixed(1)}°`, color: Math.abs(imu.pitch) > 10 ? '#f59e0b' : '#0284c7' },
              { label: 'Total Load', value: `${(totalLoad / 1000).toFixed(2)}t`, color: '#38bdf8' },
              { label: 'Risk Level', value: risk.level.toUpperCase(), color: risk.level === 'critical' ? '#ef4444' : risk.level === 'warning' ? '#f59e0b' : '#22c55e' },
            ].map(m => (
              <div key={m.label} className="flex justify-between gap-4 text-[11px]">
                <span className="text-[var(--muted-foreground)]">{m.label}</span>
                <span className="font-mono font-bold" style={{ color: m.color }}>{m.value}</span>
              </div>
            ))}
          </div>

          {/* Real-time Imbalance Arrow Badge */}
          {imbalancePct > 8 && (
            <div
              className={`absolute top-4 right-4 glass rounded-xl px-3.5 py-2 flex items-center gap-2 border-2 font-mono text-xs font-bold ${imbalancePct > 15
                  ? 'border-red-500/60 text-red-400 bg-red-500/15'
                  : 'border-amber-500/60 text-amber-400 bg-amber-500/15'
                }`}
            >
              {heavySide === 'left' ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}
              <span>{heavySide === 'left' ? 'Left heavy' : 'Right heavy'} {imbalancePct.toFixed(1)}%</span>
            </div>
          )}

          {/* Legend */}
          <div className="absolute bottom-4 left-4 glass rounded-xl p-3">
            <div className="text-[10px] font-mono text-[var(--muted-foreground)] mb-2">OPEN CARGO LOAD ZONES</div>
            {[
              { color: '#22c55e', label: 'Balanced (<75%)' },
              { color: '#f59e0b', label: 'Warning (75–90% / >8% shift)' },
              { color: '#ef4444', label: 'Critical (>90% / >15% shift)' },
              { color: '#facc15', label: '● Center of Gravity' },
            ].map(l => (
              <div key={l.label} className="flex items-center gap-2 mb-1">
                <div className="w-3 h-3 rounded-sm" style={{ background: l.color }} />
                <span className="text-[10px] text-[var(--foreground)]">{l.label}</span>
              </div>
            ))}
          </div>

          {/* Controls hint */}
          <div className="absolute bottom-4 right-4 text-[10px] text-[var(--muted-foreground)] font-mono">
            Left drag: rotate · Scroll: zoom · Right drag: pan
          </div>
        </div>

        {/* Data panel */}
        <div className="w-full lg:w-64 border-t lg:border-t-0 lg:border-l border-[var(--border)] bg-[var(--card)] p-4 space-y-4 overflow-y-auto">
          <h3 className="text-[11px] font-mono text-[var(--muted-foreground)]">LOAD CELLS</h3>
          {lc.map((cell: any) => (
            <div key={cell.id}>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-[var(--foreground)]">{cell.label}</span>
                <span className="font-mono" style={{ color: cell.status === 'critical' ? '#ef4444' : cell.status === 'warning' ? '#f59e0b' : '#22c55e' }}>
                  {cell.percentage.toFixed(1)}%
                </span>
              </div>
              <div className="progress-bar h-2">
                <div className="h-full rounded-full" style={{
                  width: `${cell.percentage}%`,
                  background: cell.status === 'critical' ? '#ef4444' : cell.status === 'warning' ? '#f59e0b' : '#22c55e'
                }} />
              </div>
              <div className="text-[9px] text-[var(--muted-foreground)] font-mono mt-0.5">{cell.weight.toLocaleString()} kg</div>
            </div>
          ))}

          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="text-[11px] font-mono text-[var(--muted-foreground)] mb-2">IMU ORIENTATION</h3>
            {[
              { k: 'Roll', v: `${imu.roll.toFixed(2)}°` },
              { k: 'Pitch', v: `${imu.pitch.toFixed(2)}°` },
              { k: 'Yaw', v: `${imu.yaw.toFixed(2)}°/s` },
              { k: 'Vibration', v: `${imu.vibration.toFixed(3)}g` },
              { k: 'Lateral Imbalance', v: `${imbalancePct.toFixed(1)}%` },
            ].map(({ k, v }) => (
              <div key={k} className="flex justify-between text-[11px] mb-1">
                <span className="text-[var(--muted-foreground)]">{k}</span>
                <span className="font-mono text-[var(--foreground)]">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
