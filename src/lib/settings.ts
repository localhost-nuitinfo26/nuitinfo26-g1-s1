/**
 * Device capabilities. The 3D hall falls back to a plain list of rooms when the
 * visitor asked the system to reduce motion, or when WebGL is unavailable.
 */
export const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Can this device afford a WebGL scene? */
export function canUseWebGL(): boolean {
  if (prefersReducedMotion()) return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    // Release the probe context at once so it never counts against the context limit.
    (gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
