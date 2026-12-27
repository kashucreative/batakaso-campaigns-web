import { Color, MeshBasicMaterial, MeshPhysicalMaterial } from 'three';

export interface MaterialOptions {
  /** Brand accent as a CSS colour string (from the `--color-accent` token). */
  accent: string;
  /** Adds a clearcoat layer to the glossy materials. Costs a second specular lobe. */
  clearcoat: boolean;
}

export interface Materials {
  /** Satin gunmetal: broad, soft reflections. */
  darkMetal: MeshPhysicalMaterial;
  /** Black chrome: near-mirror reflections on a dark base. */
  blackChrome: MeshPhysicalMaterial;
  /** Glossy accent-coloured lacquer. */
  limeGloss: MeshPhysicalMaterial;
  /** Unlit accent colour that matches the CSS accent exactly (rings, inlays). */
  limeGlow: MeshBasicMaterial;
  setClearcoat(enabled: boolean): void;
  dispose(): void;
}

/** The whole scene shares these four materials, so it compiles four shader programs at most. */
export function createMaterials({ accent, clearcoat }: MaterialOptions): Materials {
  const accentColor = new Color(accent);

  const darkMetal = new MeshPhysicalMaterial({
    color: 0x7c7e82,
    metalness: 1,
    roughness: 0.4,
  });

  const blackChrome = new MeshPhysicalMaterial({
    color: 0x3f4146,
    metalness: 1,
    roughness: 0.16,
    clearcoatRoughness: 0.08,
  });

  // Not tone mapped, so the lit colour stays close to the brand accent.
  const limeGloss = new MeshPhysicalMaterial({
    color: accentColor,
    metalness: 0.1,
    roughness: 0.3,
    clearcoatRoughness: 0.12,
    emissive: accentColor,
    emissiveIntensity: 0.1,
    toneMapped: false,
  });

  const limeGlow = new MeshBasicMaterial({ color: accentColor, toneMapped: false });

  const coated = [blackChrome, limeGloss];
  let coatEnabled: boolean | null = null;

  function setClearcoat(enabled: boolean): void {
    if (enabled === coatEnabled) return;
    coatEnabled = enabled;
    for (const material of coated) {
      material.clearcoat = enabled ? 1 : 0;
      material.needsUpdate = true;
    }
  }
  setClearcoat(clearcoat);

  return {
    darkMetal,
    blackChrome,
    limeGloss,
    limeGlow,
    setClearcoat,
    dispose() {
      darkMetal.dispose();
      blackChrome.dispose();
      limeGloss.dispose();
      limeGlow.dispose();
    },
  };
}
