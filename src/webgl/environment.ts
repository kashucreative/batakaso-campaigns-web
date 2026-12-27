import {
  BackSide,
  BoxGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { disposeObject } from './disposeObject';

export interface EnvironmentOptions {
  /** Brand accent as a CSS colour string. */
  accent: string;
  /** Page background as a CSS colour string; tints the walls of the room. */
  background: string;
}

export interface Environment {
  texture: Texture;
  dispose(): void;
}

/**
 * A small branded light studio, prefiltered for image-based lighting: a black room with one
 * white softbox (upper left), a tall accent-coloured strip (right), a thin white kicker
 * (back left), a faint cool fill from below and two large dim panels (ceiling, front). Dark metal picks these up as crisp white
 * and lime reflections. Emitters are HDR (colour values above 1).
 */
export function createEnvironment(
  renderer: WebGLRenderer,
  { accent, background }: EnvironmentOptions,
): Environment {
  const scene = new Scene();

  scene.add(
    new Mesh(
      new BoxGeometry(30, 30, 30),
      new MeshBasicMaterial({ color: new Color(background).multiplyScalar(2), side: BackSide }),
    ),
  );

  const addPanel = (
    width: number,
    height: number,
    color: Color,
    intensity: number,
    position: readonly [number, number, number],
  ) => {
    const panel = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({ color: color.multiplyScalar(intensity), side: DoubleSide }),
    );
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  };

  addPanel(9, 6, new Color(0xffffff), 7, [-6, 8, 7]); // softbox
  addPanel(1.6, 14, new Color(accent), 9, [10, 1, 1]); // lime strip
  addPanel(1.2, 10, new Color(0xffffff), 4, [-9, 0, -6]); // kicker
  addPanel(14, 6, new Color(0x8c9db5), 0.8, [0, -10, 4]); // cool fill
  // Two large, dim panels so flat faces never reflect pure black.
  addPanel(24, 24, new Color(0xffffff), 1.0, [0, 13, 1]); // ceiling
  addPanel(20, 12, new Color(0xffffff), 0.5, [0, 1, 16]); // front, behind the camera

  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.03);
  generator.dispose();
  disposeObject(scene);

  return {
    texture: target.texture,
    dispose: () => target.dispose(),
  };
}
