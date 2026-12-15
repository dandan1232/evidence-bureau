import { Canvas } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import { KeyModel } from '../models/KeyModel'
import { StudioReflections } from '../models/StudioReflections'
import { ModelBoundary } from '../workbench/StaticEvidenceModel'
import styles from './Field.module.css'

function KeyInLock({ phase, hatch }: { phase: number; hatch: boolean }) {
  const slide = Math.min(phase * 1.6, 1)
  const angle = hatch ? (Math.max(0, phase - 0.625) * Math.PI) / 0.75 : 0
  return (
    <>
      <color attach="background" args={['#181a1a']} />
      <StudioReflections />
      <hemisphereLight args={['#fff6ed', '#716555', 1.8]} />
      <directionalLight position={[-1, 2, 3]} intensity={3.5} />
      <group position-x={0.61}>
        <mesh>
          <boxGeometry args={[0.12, 1.24, 1.12]} />
          <meshStandardMaterial
            color={hatch ? '#475359' : '#78492d'}
            metalness={hatch ? 0.6 : 0.08}
            roughness={0.57}
          />
        </mesh>
        <mesh rotation-z={Math.PI / 2} position-x={-0.09}>
          <cylinderGeometry args={[0.267, 0.267, 0.09, 64]} />
          <meshStandardMaterial
            color={hatch ? '#958777' : '#d8b373'}
            metalness={0.85}
            roughness={0.36}
          />
        </mesh>
        <mesh rotation-z={Math.PI / 2} position-x={-0.13}>
          <cylinderGeometry args={[0.164, 0.164, 0.045, 64]} />
          <meshStandardMaterial
            color="#796b57"
            metalness={0.67}
            roughness={0.42}
          />
        </mesh>
        <mesh position-x={-0.16} rotation-x={angle}>
          <boxGeometry args={[0.017, 0.133, 0.044]} />
          <meshStandardMaterial color="#141413" />
        </mesh>
        {[-0.214, 0.214].map((z) => (
          <mesh key={z} position={[-0.139, 0, z]}>
            <sphereGeometry args={[0.021, 16, 12]} />
            <meshStandardMaterial color="#a49a88" metalness={0.7} />
          </mesh>
        ))}
      </group>
      <group
        position-x={-0.22 + slide * (hatch ? 0.63 : 0.25)}
        rotation-x={angle}
      >
        <group position-y={-0.145}>
          <KeyModel tool="white-light" />
        </group>
      </group>
    </>
  )
}

export function KeyTrial({
  hatch,
  onFinish,
  onCancel,
}: {
  hatch: boolean
  onFinish: () => void
  onCancel: () => void
}) {
  const [failed, setFailed] = useState(
    () => typeof WebGL2RenderingContext === 'undefined',
  )
  const [playing, setPlaying] = useState(false)
  const [phase, setPhase] = useState(0)
  useEffect(() => {
    if (!playing) return
    let request = 0
    const start = performance.now()
    const tick = (time: number) => {
      const value = Math.min(1, Math.max(0, time - start) / 1500)
      setPhase(value)
      if (value < 1) request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [playing])
  const done = phase === 1
  return (
    <section className={styles.field} aria-label="黄铜钥匙试验">
      <div className={styles.viewer}>
        {failed ? (
          <p>三维视图不可用，可用文字核对试验结果。</p>
        ) : (
          <div className={styles.scene}>
            <ModelBoundary fallback={null} onError={() => setFailed(true)}>
              <Canvas
                frameloop="demand"
                camera={{
                  position: [-1.45, 0.62, 1.52],
                  fov: 39,
                  near: 0.01,
                  far: 10,
                }}
              >
                <KeyInLock hatch={hatch} phase={phase} />
              </Canvas>
            </ModelBoundary>
          </div>
        )}
      </div>
      <aside className={styles.panel}>
        <header>
          <h1>{hatch ? '北墙检修盖板' : '407 客房门'}</h1>
          <span>钥匙试验</span>
        </header>
        <div className={styles.details}>
          <h2>黄铜钥匙</h2>
          <p role="status">
            {done
              ? hatch
                ? '钥匙可以转动，盖板锁已打开。两处试验结果已可核对。'
                : '钥匙无法插入，客房门锁与钥匙齿形不符。'
              : playing
                ? '正在比对…'
                : '观察钥匙能否插入并转动。'}
          </p>
          <div className={styles.actions}>
            {done ? (
              <button type="button" onClick={onFinish}>
                {hatch ? '打开盖板并归档' : '返回客房'}
              </button>
            ) : (
              <button
                type="button"
                disabled={playing}
                onClick={() => {
                  if (
                    failed ||
                    window.matchMedia('(prefers-reduced-motion: reduce)')
                      .matches
                  )
                    setPhase(1)
                  else setPlaying(true)
                }}
              >
                试用钥匙
              </button>
            )}
            {!done && (
              <button type="button" onClick={onCancel}>
                取消
              </button>
            )}
          </div>
        </div>
      </aside>
    </section>
  )
}
