import {
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector2,
  type BufferGeometry,
  type Material,
} from 'three';
import type { Materials } from '../materials';

export interface FrontLever {
  readonly object: Group;
  /**
   * Angle of the arm in radians, turning about the horizontal axis through the collar:
   * 0 points straight up along the plate, a quarter turn points straight at the viewer,
   * more than that points down.
   */
  setAngle(angle: number): void;
  /** Frees the lever's geometries and its own materials (not the shared ones it was given). */
  dispose(): void;
}

/** Distance from the plate to the point the arm turns about, inside the collar's dish. */
const PIVOT_Z = 0.1;
const TURN = Math.PI / 2;

function roundedRect(width: number, height: number, radius: number): Shape {
  const x = width / 2;
  const y = height / 2;
  const shape = new Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.absarc(x - radius, -y + radius, radius, -TURN, 0, false);
  shape.lineTo(x, y - radius);
  shape.absarc(x - radius, y - radius, radius, 0, TURN, false);
  shape.lineTo(-x + radius, y);
  shape.absarc(-x + radius, y - radius, radius, TURN, Math.PI, false);
  shape.lineTo(-x, -y + radius);
  shape.absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** The recess of a six-lobed screw head. */
function star(outer: number, inner: number): Shape {
  const shape = new Shape();
  for (let k = 0; k < 12; k += 1) {
    const radius = k % 2 === 0 ? outer : inner;
    const angle = (k / 12) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (k === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/**
 * A slot-machine lever built to be seen from the front: a vertical mount plate with two
 * screws, a round collar with a glowing accent ring, and an arm (tapered shaft, ball) that
 * comes out of the collar towards the viewer. One unit is the diameter of the collar; the
 * plate lies in the xy plane and faces +z, the collar is centred on the origin.
 */
export function createFrontLever(materials: Materials): FrontLever {
  const geometries: BufferGeometry[] = [];
  const ownMaterials: Material[] = [];
  const own = <T extends Material>(material: T): T => {
    ownMaterials.push(material);
    return material;
  };
  const mesh = (geometry: BufferGeometry, material: Material): Mesh => {
    geometries.push(geometry);
    return new Mesh(geometry, material);
  };

  // Black satin metal for plate, collar and shaft: the shared gunmetal, darker and a touch rougher.
  const blackSatin = own(materials.darkMetal.clone());
  blackSatin.color.set(0x2c2d30);
  blackSatin.roughness = 0.46;
  const collarMetal = own(blackSatin.clone());
  collarMetal.side = DoubleSide;
  const recess = own(new MeshBasicMaterial({ color: 0x040404 }));
  const halo = own(materials.limeGlow.clone());
  halo.transparent = true;
  halo.opacity = 0.26;
  halo.depthWrite = false;

  const object = new Group();

  // Mount plate, front face in the plane z = 0.
  const plateGeometry = new ExtrudeGeometry(roundedRect(0.62, 1.9, 0.1), {
    depth: 0.07,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
    curveSegments: 10,
  });
  plateGeometry.translate(0, 0, -0.082);
  object.add(mesh(plateGeometry, blackSatin));

  for (const y of [-0.77, 0.77]) {
    const head = mesh(new CylinderGeometry(0.055, 0.055, 0.024, 28), materials.blackChrome);
    head.rotation.x = TURN;
    head.position.set(0, y, 0.012);
    const slot = mesh(new ShapeGeometry(star(0.034, 0.019)), recess);
    slot.position.set(0, y, 0.0245);
    slot.rotation.z = y > 0 ? 0.3 : 1.1;
    object.add(head, slot);
  }

  // Collar: a flange, a raised ring that carries the glowing inlay, and a shallow dish.
  const profile = [
    [0.5, 0],
    [0.5, 0.07],
    [0.47, 0.1],
    [0.37, 0.1],
    [0.355, 0.15],
    [0.31, 0.16],
    [0.25, 0.16],
    [0.12, 0.1],
    [0, 0.1],
  ].map(([radius = 0, height = 0]) => new Vector2(radius, height));
  const collar = mesh(new LatheGeometry(profile, 72), collarMetal);
  collar.rotation.x = TURN;
  object.add(collar);

  const ring = mesh(new RingGeometry(0.258, 0.302, 72), materials.limeGlow);
  ring.position.z = 0.1615;
  const ringHalo = mesh(new RingGeometry(0.232, 0.33, 72), halo);
  ringHalo.position.z = 0.161;
  object.add(ringHalo, ring);

  // The arm: its parts are stacked along local +y and it turns about the x axis.
  const arm = new Group();
  arm.position.z = PIVOT_Z;
  object.add(arm);

  const along = (part: Mesh, y: number): Mesh => {
    part.position.y = y;
    arm.add(part);
    return part;
  };
  along(mesh(new CylinderGeometry(0.095, 0.13, 0.12, 36), blackSatin), 0.05);
  along(mesh(new CylinderGeometry(0.104, 0.104, 0.035, 36), materials.blackChrome), 0.2);
  along(mesh(new CylinderGeometry(0.125, 0.075, 1.6, 44), blackSatin), 0.9);
  along(mesh(new CylinderGeometry(0.136, 0.136, 0.05, 36), materials.blackChrome), 1.7);
  along(mesh(new SphereGeometry(0.44, 56, 36), materials.limeGloss), 2.1);

  return {
    object,
    setAngle(angle) {
      arm.rotation.x = angle;
    },
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const material of ownMaterials) material.dispose();
    },
  };
}
