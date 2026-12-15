import {
  ContactShadows,
  Grid,
  Html,
  Line,
  OrbitControls,
  useGLTF,
} from '@react-three/drei'
import { applyProps, Canvas, useThree } from '@react-three/fiber'
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react'
import { Box3, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'

import type {
  EvidenceDefinition,
  HotspotDefinition,
  ToolId,
} from '../../cases/schema'
import { CameraModel } from '../models/CameraModel'
import { KeyModel } from '../models/KeyModel'
import { KEY_PITCH_POINTS } from '../models/key-geometry'
import { StudioReflections } from '../models/StudioReflections'
import { ModelBoundary, StaticEvidenceModel } from './StaticEvidenceModel'
import { getMeasuredAxis, isPointInHotspot } from './surface-inspection'
import styles from './EvidenceViewport.module.css'

export type ViewCommand = {
  sequence: number
  type:
    | 'rotate-left'
    | 'rotate-right'
    | 'zoom-in'
    | 'zoom-out'
    | 'reset'
    | 'inspect'
    | 'focus-clue'
  hotspot?: HotspotDefinition
}

type EvidenceViewportProps = {
  evidence: EvidenceDefinition
  hotspot?: HotspotDefinition
  selectedTool: ToolId
  command: ViewCommand
  onObservationChange: (observation: CameraObservation) => void
  authoringHotspot?: {
    center: [number, number, number]
    radius: number
  }
  guidedHotspot?: HotspotDefinition
  onGuidedRecord?: () => void
}

export type CameraObservation = {
  cameraDistance: number
  viewAngleDeg: number
  targetedHotspotId?: string
  measuredDimensions?: { width?: number; depth?: number }
}

type MarkerPosition = { x: number; y: number; visible: boolean }

export function EvidenceViewport({
  evidence,
  hotspot,
  selectedTool,
  command,
  onObservationChange,
  authoringHotspot,
  guidedHotspot,
  onGuidedRecord,
}: EvidenceViewportProps) {
  const [webGLAvailable] = useState(supportsWebGL)
  const evidenceId = evidence.id
  const isStatic = evidence.representation === 'glb'
  const isDetailed = evidence.representation === 'procedural'
  const [assetStatus, setAssetStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  )
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [tabletopBounds, setTabletopBounds] = useState<Box3 | null>(null)
  const [targetedHotspotId, setTargetedHotspotId] = useState<string>()
  const [markerPosition, setMarkerPosition] = useState<MarkerPosition>({
    x: 50,
    y: 50,
    visible: false,
  })
  const updateMarkerPosition = useCallback((next: MarkerPosition) => {
    setMarkerPosition((previous) =>
      previous.x === next.x &&
      previous.y === next.y &&
      previous.visible === next.visible
        ? previous
        : next,
    )
  }, [])
  const [measurementPoints, setMeasurementPoints] = useState<Vector3[]>([])
  const [measuredDimensions, setMeasuredDimensions] = useState<{
    width?: number
    depth?: number
  }>({})
  const handleModelLoaded = useCallback((bounds: Box3) => {
    setTabletopBounds(bounds)
    setAssetStatus('ready')
  }, [])
  const handleModelError = useCallback(() => setAssetStatus('error'), [])
  const measureBetween = (first: Vector3, second: Vector3) => {
    setMeasurementPoints([first, second])
    const axis = getMeasuredAxis(first, second)
    if (axis) {
      const distance = first.distanceTo(second)
      setMeasuredDimensions((previous) => ({ ...previous, [axis]: distance }))
    }
  }
  const selectMeasurementPoint = (point: Vector3) => {
    if (measurementPoints.length === 1 && measurementPoints[0]) {
      measureBetween(measurementPoints[0], point)
    } else {
      setMeasurementPoints([point])
    }
  }
  const measureTabletop = (axis: 'width' | 'depth') => {
    if (!tabletopBounds || tabletopBounds.isEmpty()) return
    const { min, max } = tabletopBounds
    const first = new Vector3(
      axis === 'width' ? min.x : max.x,
      max.y,
      axis === 'width' ? max.z : min.z,
    )
    measureBetween(first, new Vector3(max.x, max.y, max.z))
  }
  const recordGuidedInspection = () => {
    if (!guidedHotspot || guidedHotspot.requiredTool !== selectedTool) return
    if (guidedHotspot.measurement) {
      if (!tabletopBounds || tabletopBounds.isEmpty()) return
      const size = tabletopBounds.getSize(new Vector3())
      const { width, depth, tolerance } = guidedHotspot.measurement
      if (
        Math.abs(size.x - width) > tolerance ||
        Math.abs(size.z - depth) > tolerance
      )
        return
      measureTabletop('width')
      measureTabletop('depth')
    }
    onGuidedRecord?.()
  }

  if (!webGLAvailable) {
    const evidenceName = evidenceNames[evidenceId] ?? '当前物证'
    return (
      <div
        className={styles.fallback}
        role="img"
        aria-label={`${evidenceName}文字预览`}
      >
        <span>WEBGL UNAVAILABLE</span>
        <strong>{evidenceName}</strong>
        <p>
          浏览器无法建立 3D 场景。你仍可阅读物证档案，换用支持 WebGL
          的桌面浏览器后可旋转检查。
        </p>
      </div>
    )
  }

  return (
    <div
      className={styles.viewport}
      data-testid="evidence-viewport"
      data-model-status={
        isStatic ? assetStatus : isDetailed ? 'ready' : 'proxy'
      }
    >
      <Canvas
        camera={
          isStatic || isDetailed
            ? {
                position: evidence.initialCamera.position,
                fov: evidence.initialCamera.fov,
                near: isDetailed ? 0.008 : 0.1,
              }
            : { position: [4.8, 3.2, 5.2], fov: 38 }
        }
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#0b0d0e']} />
        <fog attach="fog" args={['#0b0d0e', 8, 15]} />
        <SceneLighting tool={selectedTool} compact={isStatic || isDetailed} />
        {isDetailed && selectedTool !== 'ultraviolet' && <StudioReflections />}
        {isStatic ? (
          <ModelBoundary
            key={loadAttempt}
            fallback={null}
            onError={handleModelError}
          >
            <Suspense fallback={null}>
              <StaticEvidenceModel
                url={evidence.modelUrl}
                tool={selectedTool}
                hotspot={hotspot}
                onLoaded={handleModelLoaded}
                onTargetChange={setTargetedHotspotId}
                onMeasure={selectMeasurementPoint}
              />
            </Suspense>
          </ModelBoundary>
        ) : isDetailed ? (
          <group
            onPointerMove={(event) => {
              if (!hotspot || event.buttons) return
              const points =
                selectedTool === 'wireframe' ? event.intersections : [event]
              setTargetedHotspotId(
                points.some(({ point }) => isPointInHotspot(point, hotspot))
                  ? hotspot.id
                  : undefined,
              )
            }}
            onPointerLeave={() => setTargetedHotspotId(undefined)}
          >
            {evidence.id === 'damaged-camera' ? (
              <CameraModel tool={selectedTool} />
            ) : (
              <KeyModel tool={selectedTool} />
            )}
            {evidence.id === 'brass-key' && selectedTool === 'measurement' && (
              <KeyPitch />
            )}
          </group>
        ) : (
          <EvidenceModel
            evidenceId={evidenceId}
            tool={selectedTool}
            authoringHotspot={authoringHotspot}
          />
        )}
        {(isStatic || isDetailed) && authoringHotspot ? (
          <mesh position={authoringHotspot.center} renderOrder={10}>
            <sphereGeometry args={[authoringHotspot.radius, 20, 12]} />
            <meshBasicMaterial
              color="#f0a83a"
              depthTest={false}
              opacity={0.6}
              transparent
              wireframe
            />
          </mesh>
        ) : null}
        {isStatic && selectedTool === 'measurement' ? (
          <>
            {measurementPoints.map((point, index) => (
              <mesh key={index} position={point} renderOrder={20}>
                <sphereGeometry args={[0.008, 12, 8]} />
                <meshBasicMaterial color="#d6b885" depthTest={false} />
              </mesh>
            ))}
            {measurementPoints.length === 2 &&
            measurementPoints[0] &&
            measurementPoints[1] ? (
              <>
                <Line
                  points={measurementPoints}
                  color="#d6b885"
                  lineWidth={1.5}
                  depthTest={false}
                />
                <Html
                  position={measurementPoints[0]
                    .clone()
                    .add(measurementPoints[1])
                    .multiplyScalar(0.5)}
                  center
                  style={{ pointerEvents: 'none' }}
                >
                  <output
                    aria-label="两点距离"
                    className={styles.distanceLabel}
                  >
                    {measurementPoints[0]
                      .distanceTo(measurementPoints[1])
                      .toFixed(3)}{' '}
                    m
                  </output>
                </Html>
              </>
            ) : null}
          </>
        ) : null}
        <ContactShadows
          position={[0, -0.03, 0]}
          opacity={0.38}
          scale={isStatic || isDetailed ? 3.5 : 8}
          blur={2.6}
          far={4.5}
        />
        <Grid
          position={[0, -0.04, 0]}
          args={[12, 12]}
          cellColor="#32383b"
          cellSize={isStatic || isDetailed ? 0.1 : 0.25}
          cellThickness={0.45}
          fadeDistance={9}
          fadeStrength={1.6}
          sectionColor="#53616a"
          sectionSize={isStatic || isDetailed ? 0.5 : 1}
          sectionThickness={0.8}
        />
        <CameraController
          command={command}
          evidence={evidence}
          hotspot={hotspot}
          selectedTool={selectedTool}
          targetedHotspotId={targetedHotspotId}
          onTargetChange={setTargetedHotspotId}
          measuredDimensions={measuredDimensions}
          onObservationChange={onObservationChange}
          onMarkerPositionChange={updateMarkerPosition}
        />
      </Canvas>

      {guidedHotspot &&
      markerPosition.visible &&
      (!isStatic || assetStatus === 'ready') ? (
        <button
          className={styles.guidedMarker}
          data-detail={isDetailed || undefined}
          type="button"
          style={{ left: `${markerPosition.x}%`, top: `${markerPosition.y}%` }}
          onClick={recordGuidedInspection}
        >
          <span aria-hidden="true">＋</span>
          {selectedTool === 'measurement' ? '测量并记录线索' : '记录线索'}
        </button>
      ) : null}

      {isStatic && assetStatus !== 'ready' ? (
        <div className={styles.assetStatus} role="status">
          {assetStatus === 'error' ? (
            <>
              <img src={evidence.posterUrl} alt="桌子物证静态预览" />
              <strong>物证模型暂时无法打开</strong>
              <p>可先查阅档案和案件材料，或重新加载模型。</p>
              <button
                type="button"
                onClick={() => {
                  useGLTF.clear(evidence.modelUrl)
                  setAssetStatus('loading')
                  setLoadAttempt((attempt) => attempt + 1)
                }}
              >
                重新加载模型
              </button>
            </>
          ) : (
            <p>正在读取物证模型…</p>
          )}
        </div>
      ) : null}

      {selectedTool === 'measurement' && isStatic && assetStatus === 'ready' ? (
        <div className={styles.measurementPanel} aria-label="物证尺寸测量">
          <p>点击表面两点测距，或使用边缘卡尺。</p>
          <div>
            <button type="button" onClick={() => measureTabletop('width')}>
              测量桌面宽度
            </button>
            <button type="button" onClick={() => measureTabletop('depth')}>
              测量桌面深度
            </button>
          </div>
          <dl aria-live="polite">
            <div>
              <dt>宽度</dt>
              <dd>
                {measuredDimensions.width === undefined
                  ? '待测量'
                  : `${measuredDimensions.width.toFixed(2)} M`}
              </dd>
            </div>
            <div>
              <dt>深度</dt>
              <dd>
                {measuredDimensions.depth === undefined
                  ? '待测量'
                  : `${measuredDimensions.depth.toFixed(2)} M`}
              </dd>
            </div>
          </dl>
        </div>
      ) : selectedTool === 'measurement' && isDetailed ? (
        <div className={styles.specimenSize}>
          {evidenceId === 'brass-key'
            ? '钥匙 84 × 29 mm · 房门锁齿距 4.1 mm'
            : '机身 138 × 92 mm'}
        </div>
      ) : selectedTool === 'measurement' && !isStatic ? (
        <div className={styles.measurementOverlay} aria-live="polite">
          <span className={styles.widthMeasure}>
            {evidenceMeasurements[evidenceId]?.width ?? '—'}
          </span>
          <span className={styles.heightMeasure}>
            {evidenceMeasurements[evidenceId]?.height ?? '—'}
          </span>
        </div>
      ) : null}

      <div className={styles.axis} aria-hidden="true">
        <span className={styles.axisY}>Y</span>
        <span className={styles.axisX}>X</span>
        <span className={styles.axisZ}>Z</span>
      </div>
    </div>
  )
}

const evidenceNames: Record<string, string> = {
  'moved-desk': '被移动过的桌子',
  'damaged-camera': '损坏的旧相机',
  'brass-key': '黄铜钥匙',
}

const evidenceMeasurements: Record<string, { width: string; height: string }> =
  {
    'moved-desk': { width: '1.42 M', height: '0.76 M' },
    'damaged-camera': { width: '138 MM', height: '92 MM' },
    'brass-key': { width: '84 MM', height: '29 MM' },
  }

function SceneLighting({ tool, compact }: { tool: ToolId; compact: boolean }) {
  if (tool === 'side-light') {
    return (
      <>
        <ambientLight intensity={0.18} />
        <spotLight
          castShadow
          angle={0.55}
          color="#e9edf0"
          intensity={compact ? 45 : 85}
          penumbra={0.6}
          position={compact ? [-1.2, 0.25, 1.2] : [-5, 1.2, 2]}
        />
      </>
    )
  }

  if (tool === 'ultraviolet') {
    return (
      <>
        <ambientLight color="#20223a" intensity={0.65} />
        <spotLight
          angle={0.75}
          color="#7771c6"
          intensity={55}
          penumbra={0.75}
          position={[2.5, 5, 3]}
        />
        <pointLight color="#b9e5d0" intensity={7} position={[-2, 1, -2]} />
      </>
    )
  }

  return (
    <>
      <hemisphereLight args={['#eef1ef', '#1b2023', 2.1]} />
      <directionalLight color="#f4f0e8" intensity={3.5} position={[4, 6, 5]} />
      <directionalLight
        color="#8195a0"
        intensity={1.2}
        position={[-4, 2, -3]}
      />
    </>
  )
}

function EvidenceModel({
  evidenceId,
  tool,
  authoringHotspot,
}: {
  evidenceId: string
  tool: ToolId
  authoringHotspot?: EvidenceViewportProps['authoringHotspot']
}) {
  if (evidenceId === 'damaged-camera') return <CameraModel tool={tool} />
  if (evidenceId === 'brass-key') return <KeyModel tool={tool} />

  return <DeskEvidence tool={tool} authoringHotspot={authoringHotspot} />
}

function DeskEvidence({
  tool,
  authoringHotspot,
}: {
  tool: ToolId
  authoringHotspot?: EvidenceViewportProps['authoringHotspot']
}) {
  const wireframe = tool === 'wireframe'
  const ultraviolet = tool === 'ultraviolet'
  const material = {
    color: ultraviolet ? '#566861' : '#b9b7ae',
    metalness: 0.05,
    roughness: tool === 'side-light' ? 0.88 : 0.72,
    wireframe,
  }

  return (
    <group position={[0, 0.05, 0]} rotation={[0, -0.24, 0]}>
      <mesh castShadow receiveShadow position={[0, 1.28, 0]}>
        <boxGeometry args={[3.2, 0.18, 1.65]} />
        <meshStandardMaterial {...material} />
      </mesh>

      {[
        [-1.27, 0.62, -0.57],
        [1.27, 0.62, -0.57],
        [-1.27, 0.62, 0.57],
        [1.27, 0.62, 0.57],
      ].map((position) => (
        <mesh
          key={position.join(':')}
          castShadow
          receiveShadow
          position={position as [number, number, number]}
        >
          <boxGeometry args={[0.18, 1.2, 0.18]} />
          <meshStandardMaterial
            {...material}
            color={ultraviolet ? '#3f514d' : '#92938e'}
          />
        </mesh>
      ))}

      <mesh castShadow position={[0, 0.88, -0.68]}>
        <boxGeometry args={[2.75, 0.12, 0.14]} />
        <meshStandardMaterial
          {...material}
          color={ultraviolet ? '#42554f' : '#8a8c87'}
        />
      </mesh>

      <mesh position={[-1.28, 0.06, 0.57]} rotation={[0.02, 0.06, 0.08]}>
        <boxGeometry args={[0.26, 0.025, 0.34]} />
        <meshStandardMaterial
          color={ultraviolet ? '#c6ebd7' : '#595d5c'}
          emissive={ultraviolet ? '#66b08d' : '#000000'}
          emissiveIntensity={ultraviolet ? 1.5 : 0}
          roughness={1}
          wireframe={wireframe}
        />
      </mesh>

      {authoringHotspot ? (
        <mesh position={authoringHotspot.center} renderOrder={10}>
          <sphereGeometry args={[authoringHotspot.radius, 20, 12]} />
          <meshBasicMaterial
            color="#f0a83a"
            depthTest={false}
            opacity={0.75}
            transparent
            wireframe
          />
        </mesh>
      ) : null}
    </group>
  )
}

function KeyPitch() {
  const [a, b] = KEY_PITCH_POINTS
  const pitch = (b[0] - a[0]) * 100
  const y = 0.046
  return (
    <>
      <Line
        points={[a, [a[0], y, a[2]], [b[0], y, b[2]], b]}
        color="#f0bb75"
        lineWidth={1.5}
        depthTest={false}
        renderOrder={10}
      />
      <Html
        position={[(a[0] + b[0]) / 2, y, b[2]]}
        center
        style={{ pointerEvents: 'none' }}
        zIndexRange={[1, 0]}
      >
        <span className={styles.distanceLabel}>{pitch.toFixed(1)} mm</span>
      </Html>
    </>
  )
}

function CameraController({
  command,
  evidence,
  hotspot,
  selectedTool,
  targetedHotspotId,
  onTargetChange,
  measuredDimensions,
  onObservationChange,
  onMarkerPositionChange,
}: {
  command: ViewCommand
  evidence: EvidenceDefinition
  hotspot?: HotspotDefinition
  selectedTool: ToolId
  targetedHotspotId?: string
  onTargetChange: (hotspotId?: string) => void
  measuredDimensions: { width?: number; depth?: number }
  onObservationChange: (observation: CameraObservation) => void
  onMarkerPositionChange: (position: MarkerPosition) => void
}) {
  const { camera, scene, size } = useThree()
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const isStatic = evidence.representation === 'glb'
  const isDetailed = evidence.representation === 'procedural'
  const configured = isStatic || isDetailed
  useEffect(() => {
    if (
      !isDetailed ||
      !(camera instanceof PerspectiveCamera) ||
      !size.width ||
      !size.height
    )
      return
    const halfAngle = (evidence.initialCamera.fov * Math.PI) / 360
    const scale = Math.max(1, (1.28 * size.height) / size.width)
    applyProps(camera, {
      fov: (360 * Math.atan(Math.tan(halfAngle) * scale)) / Math.PI,
    })
    camera.updateProjectionMatrix()
  }, [camera, evidence, isDetailed, size])
  const target = useMemo(
    () =>
      new Vector3(
        ...(configured
          ? evidence.initialCamera.target
          : ([0, 0.7, 0] as const)),
      ),
    [evidence, configured],
  )
  const limits = configured
    ? evidence.cameraLimits
    : {
        minDistance: 2.4,
        maxDistance: 9,
        minPolarAngleDeg: 14.4,
        maxPolarAngleDeg: 165.6,
      }
  const raycaster = useMemo(() => new Raycaster(), [])
  const handledCommand = useRef(0)
  const hotspotPosition = useMemo(
    () => new Vector3(...(hotspot?.shape.center ?? [0, 0.7, 0])),
    [hotspot],
  )
  const hotspotNormal = useMemo(
    () => new Vector3(...(hotspot?.surfaceNormal ?? [0, 0, 1])),
    [hotspot],
  )

  const reportObservation = useCallback(() => {
    const projected = hotspotPosition.clone().project(camera)
    onMarkerPositionChange({
      x: Math.round((projected.x + 1) * 5000) / 100,
      y: Math.round((1 - projected.y) * 5000) / 100,
      visible: projected.z > -1 && projected.z < 1,
    })
    const hotspotToCamera = camera.position.clone().sub(hotspotPosition)
    const cameraDistance = hotspotToCamera.length()
    const viewAngleDeg =
      (hotspotToCamera.normalize().angleTo(hotspotNormal) * 180) / Math.PI
    onObservationChange({
      cameraDistance: Math.round(cameraDistance * 10) / 10,
      viewAngleDeg: Math.round(viewAngleDeg),
      targetedHotspotId,
      measuredDimensions,
    })
  }, [
    camera,
    hotspotNormal,
    hotspotPosition,
    onObservationChange,
    targetedHotspotId,
    measuredDimensions,
    onMarkerPositionChange,
  ])

  useEffect(() => {
    if (command.sequence === handledCommand.current) return
    handledCommand.current = command.sequence
    if (command.type === 'inspect') {
      const model = scene.getObjectByName('static-evidence-model')
      if (model && hotspot) {
        raycaster.setFromCamera(new Vector2(0, 0), camera)
        const intersections = raycaster.intersectObject(model, true)
        const hit =
          selectedTool === 'wireframe'
            ? intersections.find(({ point }) =>
                isPointInHotspot(point, hotspot),
              )
            : intersections[0]
        onTargetChange(
          hit && isPointInHotspot(hit.point, hotspot) ? hotspot.id : undefined,
        )
      }
      return
    }
    onTargetChange(undefined)
    if (command.type === 'focus-clue' && command.hotspot) {
      target.fromArray(command.hotspot.shape.center)
      const normal = new Vector3(
        ...(command.hotspot.surfaceNormal ?? [0, 0, 1]),
      )
      normal
        .add(
          isDetailed
            ? new Vector3(0, 0.12, 0.32)
            : new Vector3(0.18, 0.18, 0.12),
        )
        .normalize()
      camera.position
        .copy(target)
        .addScaledVector(
          normal,
          command.hotspot.focusDistance ?? (isStatic ? 1.65 : 3.8),
        )
    } else if (command.type === 'reset') {
      target.fromArray(configured ? evidence.initialCamera.target : [0, 0.7, 0])
      camera.position.fromArray(
        configured ? evidence.initialCamera.position : [4.8, 3.2, 5.2],
      )
    } else if (command.type === 'zoom-in') {
      camera.position.sub(target).multiplyScalar(0.82).add(target)
    } else if (command.type === 'zoom-out') {
      camera.position.sub(target).multiplyScalar(1.2).add(target)
    } else {
      const angle = command.type === 'rotate-left' ? 0.32 : -0.32
      const x = camera.position.x - target.x
      const z = camera.position.z - target.z
      camera.position.set(
        target.x + x * Math.cos(angle) - z * Math.sin(angle),
        camera.position.y,
        target.z + x * Math.sin(angle) + z * Math.cos(angle),
      )
    }

    const offset = camera.position.clone().sub(target)
    offset.clampLength(limits.minDistance, limits.maxDistance)
    camera.position.copy(target).add(offset)
    camera.lookAt(target)
    controls.current?.target.copy(target)
    controls.current?.update()
    camera.updateProjectionMatrix()
  }, [
    camera,
    command,
    configured,
    evidence,
    hotspot,
    isDetailed,
    isStatic,
    limits.minDistance,
    limits.maxDistance,
    onTargetChange,
    raycaster,
    scene,
    selectedTool,
    target,
  ])

  useEffect(() => {
    reportObservation()
  }, [reportObservation])

  return (
    <OrbitControls
      ref={controls}
      enableDamping
      keyEvents={isStatic}
      dampingFactor={0.08}
      maxDistance={limits.maxDistance}
      maxPolarAngle={(limits.maxPolarAngleDeg * Math.PI) / 180}
      minDistance={limits.minDistance}
      minPolarAngle={(limits.minPolarAngleDeg * Math.PI) / 180}
      onStart={() => onTargetChange(undefined)}
      onChange={reportObservation}
      onEnd={reportObservation}
      target={target}
    />
  )
}

function supportsWebGL() {
  if (typeof window === 'undefined' || !('WebGLRenderingContext' in window)) {
    return false
  }

  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}
