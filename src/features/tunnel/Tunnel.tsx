import { useState } from 'react'
import { WalkView } from '../room/WalkView'
import type { Floor, Viewpoint } from '../room/navigation'
import styles from '../room/Field.module.css'
import { TunnelScene } from './TunnelScene'

const landing: Viewpoint = { x: 0, z: 7, yaw: 0, pitch: -13, low: false }
const floor: Floor = { bounds: [-0.78, 0.78, 0.48, 7.43], obstacles: [] }
const stops = [
  {
    name: '入口地面',
    title: '横纹靴印',
    x: -0.32,
    z: 4.9,
    y: 0,
    description: '靴印宽约 12 厘米，横向粗纹切开地面的积尘。',
  },
  {
    name: '深处地面',
    title: '细斜纹鞋印',
    x: 0.24,
    z: 2.1,
    y: 0,
    description: '鞋印宽约 9 厘米，细斜纹表面覆有薄灰，鞋跟与前掌分开。',
  },
  {
    name: '尽头墙面',
    title: '旧值班签牌',
    x: 0.32,
    z: 0.07,
    y: 1.38,
    description: '墙上还挂着一块值班签牌，姓名栏已经磨损，无法辨认。',
  },
]

function facing(pose: Viewpoint, point: (typeof stops)[number]) {
  const dx = point.x - pose.x,
    dz = pose.z - point.z
  const distance = Math.hypot(dx, dz)
  const direction = Math.atan2(dx, dz) - (pose.yaw * Math.PI) / 180
  const pitch =
    (Math.atan2(point.y - (pose.low ? 0.59 : 1.56), distance) * 180) / Math.PI
  return (
    distance < 1.52 &&
    Math.cos(direction) > 0.94 &&
    Math.abs(pitch - pose.pitch) < 23
  )
}

export function Tunnel({
  recorded,
  onRecord,
  onReturn,
}: {
  recorded: boolean
  onRecord: () => void
  onReturn: () => void
}) {
  const [pose, setPose] = useState(landing)
  const [found, setFound] = useState<string[]>(() =>
    recorded ? stops.map((point) => point.title) : [],
  )
  const [wrong, setWrong] = useState(false)
  const point = stops.find((item) => facing(pose, item))
  const complete = found.length === stops.length
  return (
    <section className={styles.field} aria-label="检修通道">
      <WalkView
        pose={pose}
        start={landing}
        floor={floor}
        setPose={setPose}
        label="检修梯下方的通道"
      >
        <TunnelScene />
      </WalkView>
      <aside className={styles.panel}>
        <header>
          <h1>检修通道</h1>
          <span>
            勘查 {found.length} / {stops.length}
          </span>
        </header>
        <p className={styles.hint}>
          从梯子向里走，低头查看积尘。也可以选择地点直接靠近。
        </p>
        <div className={styles.actions}>
          {stops.map((item) => (
            <button
              key={item.name}
              type="button"
              aria-pressed={point === item}
              onClick={() => {
                const wall = item.y > 0
                setPose({
                  x: item.x,
                  z: item.z + (wall ? 0.8 : 0.77),
                  yaw: 0,
                  pitch: wall ? -13 : -38,
                  low: !wall,
                })
              }}
            >
              {item.name}
            </button>
          ))}
        </div>
        <div className={styles.details} aria-live="polite">
          {point ? (
            <>
              <h2>{point.title}</h2>
              <p>{point.description}</p>
              {!found.includes(point.title) && (
                <button
                  type="button"
                  onClick={() => setFound([...found, point.title])}
                >
                  记录{point.title}
                </button>
              )}
            </>
          ) : (
            <>
              <h2>寻找痕迹</h2>
              <p>蹲下或将视线对准附近的地面和墙面，观察纹路与字迹。</p>
            </>
          )}
          {found.length > 0 && <p>已检查 · {found.join('、')}</p>}
        </div>
        {recorded ? (
          <p role="status">
            已归档。两组鞋印的宽度与纹路不同，签牌无法证明是谁留下了鞋印。
          </p>
        ) : complete ? (
          <div className={styles.details}>
            <h2>三处痕迹能说明什么？</h2>
            <div className={styles.actions}>
              <button type="button" onClick={() => setWrong(true)}>
                值班人员留下了窄鞋印
              </button>
              <button type="button" onClick={onRecord}>
                鞋印有两种，身份无法确定
              </button>
            </div>
            {wrong && (
              <p role="status">
                签牌上的姓名已经看不清，鞋印上也没有身份信息。
              </p>
            )}
          </div>
        ) : null}
        <button type="button" onClick={onReturn}>
          沿梯子返回客房
        </button>
      </aside>
    </section>
  )
}
