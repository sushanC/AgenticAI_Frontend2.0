import { useEffect, useRef, useState } from 'react';
import { LiquidGlass } from '@ybouane/liquidglass';
import './LiquidGlassStage.css';

function detectWebGLSupport() {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Reusable React 19 StrictMode-safe host for `@ybouane/liquidglass`.
 *
 * Library constraints honored here:
 * - Every glass surface (`[data-liquid-glass]`) MUST be a direct DOM child of `root`.
 * - Background gradients/content MUST live in a sibling child inside `root` (root itself is never captured).
 * - One WebGL context per stage; avoids duplicate init on rerenders.
 * - Async init cancellation guard prevents leaked WebGL contexts/canvases under React StrictMode.
 * - Falls back cleanly via `data-lg-fallback="true"` if WebGL is unavailable or initialization fails.
 */
export default function LiquidGlassStage({
  className = '',
  defaults,
  refreshKey = '',
  children,
}) {
  const rootRef = useRef(null);
  const instanceRef = useRef(null);
  const defaultsRef = useRef(defaults);
  const [fallback, setFallback] = useState(() => !detectWebGLSupport());

  useEffect(() => {
    defaultsRef.current = defaults;
  }, [defaults]);

  useEffect(() => {
    if (fallback) return undefined;
    const root = rootRef.current;
    if (!root) return undefined;

    let cancelled = false;
    let activeInstance = null;

    const glassElements = Array.from(root.children).filter(
      el => el instanceof HTMLElement && el.hasAttribute('data-liquid-glass')
    );

    if (glassElements.length === 0) {
      return undefined;
    }

    LiquidGlass.init({
      root,
      glassElements,
      defaults: defaultsRef.current,
    })
      .then(instance => {
        if (cancelled) {
          instance.destroy();
          return;
        }
        activeInstance = instance;
        instanceRef.current = instance;
      })
      .catch(err => {
        if (!cancelled) {
          console.warn('[LiquidGlassStage] Falling back to CSS glass:', err);
          setFallback(true);
        }
      });

    return () => {
      cancelled = true;
      const toDestroy = activeInstance || instanceRef.current;
      instanceRef.current = null;
      activeInstance = null;
      if (toDestroy) {
        try {
          toDestroy.destroy();
        } catch (err) {
          console.warn('[LiquidGlassStage] Error during destroy:', err);
        }
      }
    };
  }, [fallback]);

  // Re-sample refraction cleanly when layout/mode transitions settle.
  useEffect(() => {
    const instance = instanceRef.current;
    if (!instance) return undefined;

    instance.markChanged();
    const t1 = window.setTimeout(() => instanceRef.current?.markChanged(), 80);
    const t2 = window.setTimeout(() => instanceRef.current?.markChanged(), 320);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [refreshKey]);

  return (
    <div
      ref={rootRef}
      className={`lg-stage-root ${className}`.trim()}
      data-lg-fallback={fallback ? 'true' : 'false'}
    >
      {children}
    </div>
  );
}
