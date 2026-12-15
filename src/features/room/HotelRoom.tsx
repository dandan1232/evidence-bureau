import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo } from 'react'

import { CameraModel } from '../models/CameraModel'
import { KeyModel } from '../models/KeyModel'
import { furnishRoom } from './hotel-furnishings'

type HotelRoomProps = {
  shift: number
  hatchOpen?: boolean
  keyOnDesk?: boolean
}

export function HotelRoom({
  shift,
  hatchOpen = false,
  keyOnDesk = true,
}: HotelRoomProps) {
  const { scene } = useGLTF(
    '/cases/vanished-tenant/evidence/desk.glb',
    false,
    false,
  )
  const room = useMemo(() => furnishRoom(scene), [scene])
  const concealed = !hatchOpen && shift <= 0
  useEffect(() => () => room.dispose(), [room])
  return (
    <>
      <hemisphereLight args={['#dbe6f4', '#967151', 1.15]} />
      <directionalLight
        position={[-4, 4.3, 3.1]}
        color="#d4e7ff"
        intensity={1.68}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5.7}
        shadow-camera-right={5.7}
        shadow-camera-top={4.4}
        shadow-camera-bottom={-4.4}
        shadow-normalBias={0.005}
        shadow-radius={3.5}
      />
      <spotLight
        position={[-1.12, 2.69, 2.4]}
        angle={0.59}
        intensity={16}
        penumbra={0.89}
        color="#ffd49a"
      />
      <pointLight
        position={[0, 1.92, 0.454]}
        intensity={1.85}
        distance={2.52}
        color="#ffd5a1"
      />
      <pointLight
        position={[2.13, 1.08, 2.117]}
        intensity={1.7}
        distance={3.4}
        color="#ffa654"
      />
      <pointLight
        position={[-1.31, 2.3, 4.84]}
        intensity={1.8}
        distance={3.73}
        color="#ffc888"
      />
      <primitive object={room.group} dispose={null} />
      <group
        position={[-0.21, 0.751, 0.42 + shift]}
        scale={0.1}
        rotation-y={0.25}
      >
        <CameraModel tool="white-light" />
      </group>
      {keyOnDesk && (
        <group
          position={[0.22, 0.755, 0.55 + shift]}
          scale={0.1}
          rotation={[-Math.PI / 2, 0, -0.36]}
        >
          <KeyModel tool="white-light" />
        </group>
      )}
      <primitive
        object={room.desk}
        position={[0, -0.01, 0.38 + shift]}
        dispose={null}
      />
      <group position={[0, 0, 0.08]} rotation-x={hatchOpen ? -1.62 : 0}>
        <mesh castShadow receiveShadow position={[0, -0.012, 0.3]}>
          <boxGeometry args={[1.26, 0.024, 0.6]} />
          <meshStandardMaterial color="#413e35" roughness={0.81} />
        </mesh>
        <mesh
          receiveShadow
          position={[0, 0.001, 0.3]}
          rotation-x={-Math.PI / 2}
        >
          <planeGeometry args={[1.26, 0.6]} />
          <meshStandardMaterial
            map={concealed ? room.dust : room.plate}
            color={concealed ? '#958777' : '#ffffff'}
            roughness={concealed ? 0.96 : 0.7}
            metalness={concealed ? 0 : 0.21}
          />
        </mesh>
        {concealed &&
          [-0.59, 0.59].flatMap((x) =>
            [0.039, 0.561].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 0.002, z]}>
                <boxGeometry args={[0.051, 0.002, 0.051]} />
                <meshStandardMaterial color="#71624b" roughness={0.84} />
              </mesh>
            )),
          )}
        {hatchOpen &&
          [-0.51, 0, 0.51].map((x) => (
            <mesh key={x} position={[x, -0.038, 0.3]}>
              <boxGeometry args={[0.039, 0.029, 0.55]} />
              <meshStandardMaterial color="#80755a" />
            </mesh>
          ))}
      </group>
    </>
  )
}
