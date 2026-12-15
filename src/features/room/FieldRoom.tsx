import { lazy, Suspense, useState } from 'react'
import { CameraModel } from '../models/CameraModel'
import { KeyModel } from '../models/KeyModel'
import { HotelRoom } from './HotelRoom'
import { KeyTrial } from './KeyTrial'
import { WalkView } from './WalkView'
import { entrance, hotelFloor, type Viewpoint } from './navigation'
import styles from './Field.module.css'

const Tunnel = lazy(async () => ({
  default: (await import('../tunnel/Tunnel')).Tunnel,
}))
const places = [
  {
    name: '写字台',
    x: 0,
    z: 0.52,
    view: { x: 0, z: 1.62, yaw: 0, pitch: -35 },
  },
  {
    name: '窗边',
    x: -2.18,
    z: 2.25,
    view: { x: -1.35, z: 2.25, yaw: 270, pitch: -4 },
  },
  {
    name: '床边',
    x: 1.52,
    z: 3.26,
    view: { x: -0.52, z: 3.15, yaw: 94, pitch: -19 },
  },
  {
    name: '房门',
    x: -1.4,
    z: 5.25,
    view: { x: -1.4, z: 4.52, yaw: 180, pitch: -12 },
  },
]
const layout = hotelFloor(0)
const shifted = hotelFloor(0.82)
shifted.obstacles = [...shifted.obstacles, [-0.63, 0.63, 0.08, 0.68]]
const hatchView: Viewpoint = {
  x: -1.06,
  z: 0.66,
  yaw: 76,
  pitch: -32,
  low: true,
}

function Plan({
  pose,
  onGo,
  moved,
}: {
  pose: Viewpoint
  onGo: (point: Viewpoint) => void
  moved: boolean
}) {
  return (
    <div className={styles.map} aria-label="407 客房平面图">
      <svg
        viewBox="-2.7 0 5.4 5.8"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {(moved ? shifted : layout).obstacles.map(([x, right, z, bottom]) => (
          <rect
            key={x}
            x={x}
            y={z}
            width={right - x}
            height={bottom - z}
            fill="#48433c"
          />
        ))}
        <path
          d="M-2.64 1.27V3.22M-1.92 5.74h1.04"
          stroke="#d1aa74"
          strokeWidth=".06"
        />
        <g transform={`translate(${pose.x} ${pose.z}) rotate(${pose.yaw})`}>
          <path
            d="M0 0L-.7 -1.1Q0 -1.55 .7 -1.1Z"
            fill="#f7c476"
            opacity=".26"
          />
          <circle r=".13" fill="#ffe0a0" stroke="#392713" strokeWidth=".04" />
        </g>
      </svg>
      {places.map((place) => (
        <button
          key={place.name}
          type="button"
          style={{
            left: `${50 + (place.x / 5.4) * 100}%`,
            top: `${(place.z / 5.8) * 100}%`,
          }}
          onClick={() =>
            onGo(
              moved && place.name === '写字台'
                ? hatchView
                : { ...place.view, low: false },
            )
          }
        >
          {place.name}
        </button>
      ))}
    </div>
  )
}

export function FieldRoom({
  inspect,
  unlocked,
  onUnlock,
  surveyed,
  onSurvey,
}: {
  inspect: (id: string) => void
  unlocked: boolean
  onUnlock: () => void
  surveyed: boolean
  onSurvey: () => void
}) {
  const [pose, setPose] = useState(entrance)
  const [below, setBelow] = useState(false)
  const [step, setStep] = useState<'table' | 'carried' | 'tested' | 'moved'>(
    unlocked ? 'moved' : 'table',
  )
  const [trial, setTrial] = useState<'door' | 'hatch'>()
  const moved = step === 'moved'
  const atDesk = Math.abs(pose.x) < 1.36 && pose.z < (moved ? 2.35 : 2.09)
  const atDoor =
    Math.abs(pose.x + 1.4) < 1.04 &&
    pose.z > 4.37 &&
    pose.yaw > 90 &&
    pose.yaw < 270
  if (below && unlocked)
    return (
      <Suspense fallback={<p>正在进入检修通道…</p>}>
        <Tunnel
          recorded={surveyed}
          onRecord={onSurvey}
          onReturn={() => {
            setBelow(false)
            setPose(hatchView)
          }}
        />
      </Suspense>
    )
  if (trial)
    return (
      <KeyTrial
        hatch={trial === 'hatch'}
        onCancel={() => setTrial(undefined)}
        onFinish={() => {
          if (trial === 'door') setStep('tested')
          else onUnlock()
          setTrial(undefined)
        }}
      />
    )
  return (
    <section className={styles.field} aria-label="407 客房现场">
      <WalkView
        pose={pose}
        setPose={setPose}
        start={entrance}
        floor={moved ? shifted : layout}
        label="407 号房第一人称视角"
      >
        <HotelRoom shift={moved ? 0.82 : 0} hatchOpen={unlocked} />
        <group
          position={[-0.21, 0.751, moved ? 1.24 : 0.42]}
          scale={0.1}
          rotation-y={0.25}
        >
          <CameraModel tool="white-light" />
        </group>
        {step === 'table' && (
          <group
            position={[0.22, 0.755, 0.55]}
            scale={0.1}
            rotation={[-Math.PI / 2, 0, -0.36]}
          >
            <KeyModel tool="white-light" />
          </group>
        )}
      </WalkView>
      <aside className={styles.panel}>
        <header>
          <h1>407 号客房</h1>
          <span>现场复原</span>
        </header>
        <Plan pose={pose} onGo={setPose} moved={moved} />
        <p className={styles.hint}>
          {unlocked
            ? '钥匙试验已归档，北墙盖板已打开。'
            : moved
              ? '已露出检修盖板，前往写字台核对。'
              : step === 'tested'
                ? '客房门锁不匹配。回到写字台看看桌下。'
                : step === 'carried'
                  ? '已拿起黄铜钥匙。去房门试一试。'
                  : '选择地点快速前往，拖动画面环视。'}
        </p>
        <div className={styles.details} aria-live="polite">
          {atDesk && moved ? (
            <>
              <h2>北墙检修口</h2>
              <p>
                {unlocked
                  ? '钥匙可以打开检修盖板，下面有一架梯子。'
                  : '向外移开桌子后，露出了一块带锁的金属盖板。'}
              </p>
              <div className={styles.actions}>
                {unlocked && (
                  <button type="button" onClick={() => setBelow(true)}>
                    进入检修通道
                  </button>
                )}
                {!unlocked && (
                  <button type="button" onClick={() => setTrial('hatch')}>
                    比对检修锁
                  </button>
                )}
                <button type="button" onClick={() => inspect('moved-desk')}>
                  检查桌子
                </button>
              </div>
            </>
          ) : atDesk ? (
            <>
              <h2>北墙写字台</h2>
              <p>
                {step !== 'table'
                  ? '桌上的钥匙已收起。'
                  : pose.low
                    ? '从低处可以查看桌腿和桌下的结构。'
                    : '桌上摆着一台相机和一把黄铜钥匙。选择物证，带回调查台检查。'}
              </p>
              <div className={styles.actions}>
                {step === 'table' && (
                  <button type="button" onClick={() => setStep('carried')}>
                    拿起黄铜钥匙
                  </button>
                )}
                {step === 'tested' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStep('moved')
                      setPose(hatchView)
                    }}
                  >
                    移开写字台
                  </button>
                )}
                <button type="button" onClick={() => inspect('moved-desk')}>
                  检查桌子
                </button>
                <button type="button" onClick={() => inspect('damaged-camera')}>
                  检查相机
                </button>
                <button type="button" onClick={() => inspect('brass-key')}>
                  检查钥匙
                </button>
              </div>
            </>
          ) : atDoor ? (
            <>
              <h2>客房正门</h2>
              {step === 'carried' && (
                <div className={styles.actions}>
                  <button type="button" onClick={() => setTrial('door')}>
                    比对客房门锁
                  </button>
                </div>
              )}
              <p>门外正对四层走廊。可去材料区调取走廊录像，核对出入记录。</p>
            </>
          ) : pose.x < -1.12 && Math.abs(pose.z - 2.25) < 1.1 ? (
            <>
              <h2>西墙窗户</h2>
              <p>窗户的开口不足以让成年人通过。房间里还可能有别的出口吗？</p>
            </>
          ) : Math.abs(pose.z - 3.2) < 1 && pose.x > -0.7 ? (
            <>
              <h2>床边</h2>
              <p>
                床铺附近没有明显打斗痕迹。从这里向北看，写字台正好挡住了墙脚。
              </p>
            </>
          ) : (
            <>
              <h2>自由勘查</h2>
              <p>
                沿着床边走向北墙，靠近写字台检查三件物证。摆放位置为调查示意。
              </p>
            </>
          )}
        </div>
        <p className={styles.keys}>
          WASD 移动 · ← → 转身 · Q / E 俯仰
          <br />C 蹲下 · F 手电筒
        </p>
      </aside>
    </section>
  )
}
