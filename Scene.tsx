import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import * as T from "three";
import { useMemo, useRef } from "react";

function Chain({ progress }: { progress: { current: number } }) {
  const mesh = useRef<T.InstancedMesh>(null!),
    light = useRef<T.DirectionalLight>(null!);
  const { width, height } = useThree((s) => s.size);
  const state = useMemo(() => {
    // Close the return path outside the frustum. Arc length keeps the pitch uniform.
    const path = new T.CatmullRomCurve3(
      [
        [3, 12],
        [5.6, 3],
        [2.25, 1.45],
        [0.1, 0.15],
        [-0.85, -1.45],
        [-2.8, -4.15],
        [-6, -7],
        [-5, -12],
        [5, -17],
        [17, -11],
        [19, 0],
        [17, 12],
        [10, 16],
      ].map(([x, y]) => new T.Vector3(x, y, 0)),
      true,
    );
    path.arcLengthDivisions = 3000;
    return {
      path,
      obj: new T.Object3D(),
      p: new T.Vector3(),
      v: new T.Vector3(),
      offset: 0,
      idle: 0,
      white: new T.Color("#ffffff"),
      red: new T.Color("#ff2010"),
      cyan: new T.Color("rgb(80,220,255)"),
    };
  }, []);
  useFrame((_, dt) => {
    const s = state,
      d = Math.min(0.05, dt),
      m = mesh.current;
    s.offset = T.MathUtils.damp(s.offset, progress.current, 4, d);
    s.idle += d * 0.00065;
    const a = s.offset,
      mobile = width < 760;
    const scale = Math.min(
      height / (mobile ? 10 : 5.25),
      width / (mobile ? 4.9 : 8.7),
    );
    m.scale.setScalar(scale);
    m.position.set(
      width * (mobile ? 0.32 : 0.265) + Math.sin(a * 8) * width * 0.14,
      mobile ? height * 0.22 : 0,
      0,
    );
    for (let i = 0; i < 80; i++) {
      const t = (i / 80 + a * 0.32 + s.idle) % 1;
      s.path.getPointAt(t, s.p);
      s.path.getTangentAt(t, s.v);
      s.obj.position.copy(s.p);
      s.obj.rotation.set(
        0,
        0.6 + Math.sin(t * Math.PI * 14) * 0.25 + ((i % 2) * Math.PI) / 2,
        Math.atan2(-s.v.x, s.v.y),
        "ZXY",
      );
      s.obj.scale.set(1, 1.6, 1);
      s.obj.updateMatrix();
      m.setMatrixAt(i, s.obj.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    light.current.color
      .copy(s.white)
      .lerp(s.red, Math.min(1, a * 4))
      .lerp(s.cyan, T.MathUtils.smoothstep(a, 0.3, 0.64))
      .lerp(s.red, T.MathUtils.smoothstep(a, 0.74, 1));
  });
  return (
    <>
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#0a0709"]} />
        <Lightformer
          position={[0, 4, 3]}
          rotation-x={-0.8}
          scale={[12, 1.1, 1]}
          intensity={6}
        />
        <Lightformer position={[0, 1, 5]} scale={[13, 0.3, 1]} intensity={5} />
        <Lightformer
          position={[-4, 0, 1]}
          rotation-y={1.57}
          scale={[1, 9, 1]}
          intensity={3}
        />
        <Lightformer
          position={[4, 0, 0]}
          rotation-y={-1.57}
          scale={[2, 10, 1]}
          color="#ff1805"
          intensity={6}
        />
        <Lightformer
          position={[0, -4, 1]}
          rotation-x={1.57}
          scale={[10, 2, 1]}
          color="#ff2408"
          intensity={2}
        />
        <Lightformer
          position={[0, 1, -4]}
          rotation-y={3.14}
          scale={[11, 1.3, 1]}
          intensity={6}
        />
        <Lightformer
          position={[0, -2, -4]}
          rotation-y={3.14}
          scale={[11, 1.3, 1]}
          color="#ff1500"
          intensity={8}
        />
      </Environment>
      <directionalLight ref={light} position={[-4, 6, 4]} intensity={2} />
      <instancedMesh
        frustumCulled={false}
        ref={mesh}
        args={[undefined, undefined, 80]}
      >
        <torusGeometry args={[0.5, 0.12, 36, 96]} />
        <meshStandardMaterial
          envMapIntensity={0.52}
          metalness={1}
          roughness={0.2}
        />
      </instancedMesh>
    </>
  );
}
export default function Scene({ progress }: { progress: { current: number } }) {
  return (
    <>
      <div className="shader">
        <ShaderGradientCanvas pixelDensity={0.65}>
          <ShaderGradient
            type="plane"
            lightType="3d"
            color1="#190003"
            color2="#ff2310"
            color3="#470202"
            uSpeed={0.14}
            uStrength={3}
            grain="off"
          />
        </ShaderGradientCanvas>
      </div>
      <div className="chain">
        <Canvas
          orthographic
          camera={{ position: [0, 0, 2000], near: 1, far: 5000, zoom: 1 }}
          dpr={[1, 1.65]}
          gl={{ alpha: true, antialias: true }}
        >
          <Chain progress={progress} />
        </Canvas>
      </div>
    </>
  );
}
