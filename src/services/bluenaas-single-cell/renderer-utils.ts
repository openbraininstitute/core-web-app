import {
  Color,
  type ColorRepresentation,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
} from 'three';

export function createBubblesInstanced(
  positions: [number, number, number][],
  color: ColorRepresentation | undefined = 0xfffff
) {
  const colors = positions.flatMap(() => new Color(color).toArray());

  const sphereGeometry = new SphereGeometry(0.8, 12, 12);
  const instancedGeometry = new InstancedBufferGeometry();

  // Copy the sphere geometry into the instanced geometry
  instancedGeometry.index = sphereGeometry.index;
  instancedGeometry.attributes.uv = sphereGeometry.attributes.uv;
  instancedGeometry.attributes.normal = sphereGeometry.attributes.normal;
  instancedGeometry.attributes.position = sphereGeometry.attributes.position;
  instancedGeometry.setAttribute(
    'sphereInstancePosition',
    new InstancedBufferAttribute(new Float32Array(positions.flat()), 3)
  );
  instancedGeometry.setAttribute(
    'sphereInstanceColor',
    new InstancedBufferAttribute(new Float32Array(colors), 3)
  );

  // Create a material that supports instancing
  const material = new ShaderMaterial({
    uniforms: {
      color: { value: color },
    },
    vertexShader: `
      attribute vec3 sphereInstancePosition;
      attribute vec3 sphereInstanceColor;
      varying vec3 vColor;
      void main() {
        vColor = sphereInstanceColor;
        vec3 transformed = position + sphereInstancePosition;
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        gl_FragColor = vec4(vColor, 1.0);
      }
    `,
  });

  const instancedMesh = new Mesh(instancedGeometry, material);

  return instancedMesh;
}
