import { Canvas } from '@react-three/fiber'
import { CameraController } from './CameraController.tsx'
import { Rack3D } from './Rack3D.tsx'

export function WarehouseScene() {
    return (
        <Canvas>
            <ambientLight />
            <CameraController />
            <Rack3D />
        </Canvas>
    )
}
