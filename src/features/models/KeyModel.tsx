import { useEffect, useMemo } from 'react'

import type { ToolId } from '../../cases/schema'
import { buildKeyGeometry } from './key-geometry'
import { keyTexture } from './key-texture'

export function KeyModel({ tool }: { tool: ToolId }) {
  const parts = useMemo(() => buildKeyGeometry(), [])
  const brass = useMemo(() => keyTexture(), [])
  useEffect(
    () => () => {
      Object.values(parts).forEach((part) => part.dispose())
      brass.dispose()
    },
    [brass, parts],
  )

  const uv = tool === 'ultraviolet'
  const side = tool === 'side-light'
  const wire = tool === 'wireframe'
  return (
    <group name="Key MT-407">
      <mesh geometry={parts.body} castShadow receiveShadow>
        {wire ? (
          <meshBasicMaterial
            color="#acbbb9"
            wireframe
            transparent
            opacity={0.28}
            depthWrite={false}
          />
        ) : (
          <meshStandardMaterial
            color={uv ? '#777c92' : '#ffffff'}
            emissive="#435571"
            emissiveIntensity={uv ? 0.24 : 0}
            map={brass}
            bumpMap={brass}
            bumpScale={side ? 0.00044 : 0.00016}
            metalness={uv ? 0.12 : 0.7}
            roughness={uv ? 0.94 : 0.41}
          />
        )}
      </mesh>
      <mesh geometry={parts.trims} castShadow>
        <meshStandardMaterial
          wireframe={wire}
          color={uv ? '#515763' : '#deb56d'}
          roughness={0.32}
          metalness={0.75}
        />
      </mesh>
      <mesh geometry={parts.floor}>
        <meshStandardMaterial
          wireframe={wire}
          color={uv ? '#405051' : '#73512b'}
          metalness={0.51}
          roughness={0.65}
        />
      </mesh>
      {!wire && (
        <>
          <mesh geometry={parts.wear}>
            <meshStandardMaterial
              color={uv ? '#656c6a' : '#ffe1a2'}
              metalness={0.4}
              roughness={0.4}
              emissive="#ffc774"
              emissiveIntensity={side ? 0.85 : 0}
            />
          </mesh>
          <mesh geometry={parts.residue}>
            <meshStandardMaterial
              color={uv ? '#ccffe2' : '#b5a688'}
              emissive="#84ffbf"
              emissiveIntensity={uv ? 2.1 : 0}
              roughness={1}
            />
          </mesh>
        </>
      )}
    </group>
  )
}
