import type { BufferGeometry, Material, Object3D, Texture } from 'three';

interface Renderable extends Object3D {
  geometry?: BufferGeometry;
  material?: Material | Material[];
}

function isTexture(value: unknown): value is Texture {
  return typeof value === 'object' && value !== null && (value as Texture).isTexture === true;
}

/**
 * Releases the GPU resources of everything under `root`: geometries, materials and the
 * textures those materials reference. Each resource is disposed once, even when shared.
 */
export function disposeObject(root: Object3D): void {
  const seen = new Set<object>();
  const once = (resource: { dispose(): void }) => {
    if (seen.has(resource)) return;
    seen.add(resource);
    resource.dispose();
  };

  root.traverse((object: Renderable) => {
    if (object.geometry) once(object.geometry);
    if (!object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (isTexture(value)) once(value);
      }
      once(material);
    }
  });
}
