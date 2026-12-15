import { useGLTF } from '@react-three/drei'
import { applyProps, Canvas, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Mesh } from 'three'

import { roomTextures } from './room-textures'

type DeskSceneProps = {
  distance: number
  overhead: boolean
  onMove: (cm: number) => void
}

// World units are metres. The plan and its projection use centimetres.
const yaw = 0.615
const elevation = 0.585
const frameWidth = 264
const frameHeight = 198

function pixelsPerCm(width: number, height: number, overhead: boolean) {
  return overhead
    ? Math.min(width / frameWidth, height / frameHeight)
    : Math.min(width / 226, height / 174)
}

export function DeskScene({ distance, overhead, onMove }: DeskSceneProps) {
  const drag = useRef<{
    id: number
    x: number
    y: number
    start: number
  } | null>(null)
  return (
    <div
      role="img"
      aria-label="407 号房北墙旁的木桌与地面检修口。可拖动桌子或使用距离滑杆。"
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        cursor: 'grab',
        touchAction: 'none',
        userSelect: 'none',
      }}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          start: distance,
        }
        onMove(distance)
      }}
      onPointerMove={(event) => {
        const from = drag.current
        if (!from || from.id !== event.pointerId) return
        const { width, height } = event.currentTarget.getBoundingClientRect()
        const scale = pixelsPerCm(width, height, overhead)
        const dx = overhead ? 0 : -Math.sin(yaw)
        const dy = overhead ? 1 : Math.cos(yaw) * Math.sin(elevation)
        const movement =
          ((event.clientX - from.x) * dx + (event.clientY - from.y) * dy) /
          (scale * (dx * dx + dy * dy))
        onMove(Math.max(0, Math.min(90, Math.round(from.start + movement))))
      }}
      onLostPointerCapture={() => {
        drag.current = null
      }}
    >
      <Canvas
        orthographic
        shadows
        frameloop="demand"
        dpr={[1, 1.5]}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#151b1c']} />
        <Suspense fallback={null}>
          <Room distance={distance} overhead={overhead} />
        </Suspense>
      </Canvas>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at 51% 45%, transparent 32%, #080e1166 74%, #070c10ce)',
        }}
      />
      {overhead ? <Plan distance={distance} /> : null}
    </div>
  )
}

function Room({
  distance,
  overhead,
}: Pick<DeskSceneProps, 'distance' | 'overhead'>) {
  const { camera, size, invalidate } = useThree()
  const { scene } = useGLTF(
    '/cases/vanished-tenant/evidence/desk.glb',
    false,
    false,
  )
  const desk = useMemo(() => {
    const model = scene.clone(true)
    model.traverse((node) => {
      if (node instanceof Mesh) {
        node.castShadow = true
        node.receiveShadow = true
      }
    })
    return model
  }, [scene])
  const textures = useMemo(() => roomTextures(), [])
  useEffect(
    () => () => {
      Object.values(textures).forEach((texture) => texture.dispose())
    },
    [textures],
  )

  useLayoutEffect(() => {
    applyProps(camera, {
      zoom: 100 * pixelsPerCm(size.width, size.height, overhead),
    })
    camera.rotation.set(
      overhead ? -Math.PI / 2 : -elevation,
      overhead ? 0 : yaw,
      0,
      'YXZ',
    )
    camera.position.set(
      0,
      overhead ? 0 : 0.35,
      0.38 + distance * (overhead ? 0.005 : 0.0065),
    )
    camera.translateZ(5)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, distance, overhead, size, invalidate])

  return (
    <>
      <hemisphereLight args={['#dbe7f5', '#b4947e', 1.65]} />
      <directionalLight position={[1, 1, 5]} intensity={0.7} color="#f0e3d4" />
      <directionalLight
        castShadow
        position={[1.3, 4, -1.1]}
        intensity={3.25}
        color="#ffedcc"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1.95}
        shadow-camera-right={1.95}
        shadow-camera-top={1.95}
        shadow-camera-bottom={-1.95}
        shadow-normalBias={0.003}
        shadow-radius={4}
      />
      <spotLight
        position={[1.1, 1.85, 1.65]}
        angle={0.62}
        intensity={14}
        color="#ffdbb0"
        penumbra={1}
      />
      <primitive
        object={desk}
        position={[0, -0.01, 0.38 + distance / 100]}
        dispose={null}
      />
      <mesh receiveShadow position={[0, 0, 4]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[16, 8]} />
        <meshStandardMaterial
          map={textures.floor}
          color="#b5b8c0"
          roughness={0.96}
        />
      </mesh>
      <mesh receiveShadow position={[0, 0.002, 0.38]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1.26, 0.6]} />
        <meshStandardMaterial
          map={textures.plate}
          roughness={0.72}
          metalness={0.22}
        />
      </mesh>
      {!overhead && (
        <group>
          <mesh receiveShadow position={[0, 2, 0]}>
            <planeGeometry args={[16, 4]} />
            <meshStandardMaterial map={textures.wall} />
          </mesh>
          <mesh receiveShadow position={[0, 0.045, 0.012]}>
            <boxGeometry args={[16, 0.09, 0.024]} />
            <meshStandardMaterial color="#342f28" />
          </mesh>
          <mesh position={[0, 0.09, 0.012]}>
            <boxGeometry args={[16, 0.009, 0.026]} />
            <meshStandardMaterial color="#988168" />
          </mesh>
          {[-1.25, -1.17, 1.26].map((x) => (
            <group key={x} position={[x, 0, 0.042]}>
              <mesh position-y={2}>
                <cylinderGeometry args={[0.024, 0.024, 4, 16]} />
                <meshStandardMaterial
                  color="#967657"
                  metalness={0.6}
                  roughness={0.49}
                />
              </mesh>
              {[0.21, 0.74, 1.37].map((y) => (
                <mesh key={y} position-y={y}>
                  <boxGeometry args={[0.07, 0.025, 0.065]} />
                  <meshStandardMaterial color="#595955" metalness={0.46} />
                </mesh>
              ))}
            </group>
          ))}
          <mesh position={[0.94, 0.37, 0.014]}>
            <boxGeometry args={[0.12, 0.13, 0.028]} />
            <meshStandardMaterial color="#aaa08b" />
          </mesh>
          {[0.925, 0.955].map((x) => (
            <mesh key={x} position={[x, 0.37, 0.028]}>
              <boxGeometry args={[0.009, 0.035, 0.002]} />
              <meshStandardMaterial color="#252423" />
            </mesh>
          ))}
          <group position={[-1.65, 0.42, 0.11]}>
            <mesh>
              <boxGeometry args={[0.88, 0.5, 0.11]} />
              <meshStandardMaterial color="#353431" />
            </mesh>
            {Array.from({ length: 13 }, (_, i) => (
              <mesh key={i} position-x={(i - 6) * 0.07}>
                <boxGeometry args={[0.046, 0.62, 0.17]} />
                <meshStandardMaterial color="#847e71" metalness={0.26} />
              </mesh>
            ))}
            {[-0.28, 0.28].map((x) => (
              <mesh key={x} position={[x, -0.36, 0]}>
                <boxGeometry args={[0.046, 0.12, 0.13]} />
                <meshStandardMaterial color="#58544d" />
              </mesh>
            ))}
          </group>
        </group>
      )}
    </>
  )
}

function Plan({ distance }: { distance: number }) {
  const visible = Math.min(60, Math.max(distance - 8, 0))
  const top = 38 + distance / 2 - frameHeight / 2
  return (
    <svg
      aria-hidden="true"
      viewBox={[-frameWidth / 2, top, frameWidth, frameHeight].join(' ')}
      width="100%"
      height="100%"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      fontSize="7"
      fill="#fcf4e6"
    >
      <text x="0" y="-4" textAnchor="middle">
        北墙
      </text>
      <path d="M-71 0H71" stroke="#d2c8ae" strokeWidth=".55" />
      <rect
        x="-63"
        y={8 + visible}
        width="126"
        height={60 - visible}
        fill="#0a1a2291"
      />
      <rect x="-63" y="8" width="126" height={visible} fill="#ffcc751f" />
      <rect
        x="-71"
        y={distance}
        width="142"
        height="76"
        fill="none"
        stroke="#fff8ea"
        strokeWidth=".8"
      />
      <g stroke="#ffd48c" fill="none">
        <rect
          x="-63"
          y="8"
          width="126"
          height="60"
          strokeDasharray="2.5 2"
          strokeWidth=".9"
        />
        <path d="M-63 14V8h6 M57 8h6v6 M63 62v6h-6 M-57 68h-6v-6" />
      </g>
      <g style={{ filter: 'drop-shadow(0 1px 1.25px #080b0e)' }}>
        <g textAnchor="end">
          <path
            stroke="#ffdfad"
            strokeWidth=".5"
            fill="none"
            d="M-63 24l-6 -4h-6"
          />
          <text x="-78" y="18">
            检修口
          </text>
          <text x="-78" y="27">
            126 × 60 cm
          </text>
        </g>
        <g transform={`translate(71 ${distance + 54})`}>
          <path stroke="#fff5dd" strokeWidth=".5" fill="none" d="M0 0l6 4h6" />
          <text x="15" y="2">
            桌面
          </text>
          <text x="15" y="11">
            142 × 76 cm
          </text>
        </g>
        {visible > 0 && (
          <g>
            <path
              stroke="#ffd48c"
              strokeWidth=".7"
              d={`M75 8h4m-2 0v${visible}m-2 0h4`}
            />
            <text x="81" y={10 + visible / 2} fill="#ffdfad">
              {visible} cm
            </text>
          </g>
        )}
      </g>
    </svg>
  )
}
