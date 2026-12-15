import { useLayoutEffect, useRef } from 'react'
import type { Group } from 'three'
import { buildTunnel } from './tunnel-room'

export function TunnelScene() {
  const holder = useRef<Group>(null)
  useLayoutEffect(() => {
    const parent = holder.current
    if (!parent) return
    const { room, dispose } = buildTunnel()
    parent.add(room)
    return () => {
      parent.remove(room)
      dispose()
    }
  }, [])
  return (
    <>
      <color attach="background" args={['#10181a']} />
      <fogExp2 attach="fog" args={['#152025', 0.079]} />
      <hemisphereLight args={['#ccdde9', '#d1a87f', 0.66]} />
      <group ref={holder} />
    </>
  )
}
