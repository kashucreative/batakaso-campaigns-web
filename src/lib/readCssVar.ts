/**
 * Reads a design token (CSS custom property) as a trimmed string, e.g. `readCssVar('--color-accent')`.
 * Lets non-CSS consumers such as the WebGL layer use the tokens instead of duplicating values.
 * Returns an empty string when the property is not defined.
 */
export function readCssVar(
  name: `--${string}`,
  element: Element = document.documentElement,
): string {
  return getComputedStyle(element).getPropertyValue(name).trim();
}
