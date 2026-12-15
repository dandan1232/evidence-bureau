import { Environment, Lightformer } from '@react-three/drei'

// Local softboxes give the brass and brushed metal readable reflections
// without loading an external HDR panorama.
export function StudioReflections() {
  return (
    <Environment frames={1} resolution={128} environmentIntensity={0.56}>
      <Lightformer
        position={[0, 4, 0]}
        rotation-x={Math.PI / 2}
        scale={[6, 4, 1]}
        intensity={2}
      />
      <Lightformer
        position={[-3, 1, 2]}
        rotation-y={Math.PI / 2}
        scale={[2, 5, 1]}
        intensity={3}
        color="#ffe9ce"
      />
      <Lightformer
        position={[3, 0, -1]}
        rotation-y={-Math.PI / 2}
        scale={[1.5, 6, 1]}
        intensity={4}
        color="#d4e4f7"
      />
      <Lightformer position={[0, 0, -3]} scale={[6, 1, 1]} intensity={2} />
    </Environment>
  )
}
