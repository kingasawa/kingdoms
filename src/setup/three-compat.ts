/**
 * Silences known, harmless console noise from third-party libraries that we
 * don't control. These are not bugs in our code:
 *
 * - "THREE.Clock ... deprecated": R3F 9.x still constructs `new THREE.Clock()`
 *   internally on every Canvas mount (Three r183 deprecated Clock for Timer).
 *   We can't change R3F without patching node_modules, and THREE.Clock is a
 *   getter-only export so it can't be replaced at runtime.
 * - "WEBGL_lose_context": a benign capability probe — not all WebViews expose
 *   this extension.
 *
 * Must be imported before @react-three/fiber.
 */
const SILENCED = [
  'THREE.Clock',
  'Clock: This module has been deprecated',
  'WEBGL_lose_context',
];

const _warn = console.warn.bind(console);
console.warn = (...args: Parameters<typeof console.warn>) => {
  const msg = args[0];
  if (typeof msg === 'string' && SILENCED.some((s) => msg.includes(s))) return;
  _warn(...args);
};
