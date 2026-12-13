'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { glassFragmentShader, glassVertexShader } from '@/lib/glass/optics';
import { MAX_SURFACES, listGlassSurfaces } from '@/lib/glass/surfaces';

/**
 * One canvas, one WebGL context, for the whole app.
 *
 * It paints the environment *and* every registered glass panel in a single
 * fragment pass, so:
 *   - there is no `backdrop-filter` and no CSS blur anywhere;
 *   - panels cost nothing per-instance (no extra context, no extra draw call);
 *   - the refraction is computed against the same environment the background
 *     uses, which is why the seam is invisible.
 *
 * The canvas sits behind the DOM (`-z-10`), so text and buttons stay native,
 * selectable and accessible while the glass is genuinely bending the scene.
 */

const ACCENT = new THREE.Vector3(0.3569, 0.549, 1.0); // #5B8CFF
const CLOUD = new THREE.Vector3(0.9294, 0.9451, 0.9686); // #EDF1F7

export function GlassCanvas() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const smallScreen = window.matchMedia('(max-width: 640px)').matches;
    if (smallScreen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return; // No WebGL: the DOM still reads fine on the ink base colour.
    }

    renderer.setClearColor(0x070a12, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.opacity = '0';
    canvas.style.transition = 'opacity 320ms ease-out';
    host.appendChild(canvas);

    const viewport = new THREE.Vector2(1, 1);
    const panels = Array.from({ length: MAX_SURFACES }, () => new THREE.Vector4(0, 0, 0, 0));
    const radii = new Float32Array(MAX_SURFACES);

    const uniforms = {
      uViewport: { value: viewport },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
      uPanelCount: { value: 0 },
      uPanels: { value: panels },
      uRadii: { value: radii },
      uAccent: { value: ACCENT },
      uCloud: { value: CLOUD },
    };

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: glassVertexShader,
      fragmentShader: glassFragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      viewport.set(width, height);
    };
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
    const onPointerMove = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    /** Re-read every panel rect. Cheap: reads only, no writes in between. */
    const measure = () => {
      const surfaces = listGlassSurfaces();
      let count = 0;
      for (const surface of surfaces) {
        if (count >= MAX_SURFACES) break;
        const rect = surface.element.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) continue;
        if (rect.bottom < -8 || rect.top > viewport.y + 8) continue;
        if (rect.right < -8 || rect.left > viewport.x + 8) continue;
        panels[count]?.set(rect.left, rect.top, rect.width, rect.height);
        radii[count] = surface.radius;
        count += 1;
      }
      uniforms.uPanelCount.value = count;
    };

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const draw = (elapsed: number, delta: number) => {
      const ease = 1 - Math.pow(0.0015, delta);
      pointer.smoothX += (pointer.x - pointer.smoothX) * ease;
      pointer.smoothY += (pointer.y - pointer.smoothY) * ease;
      uniforms.uPointer.value.set(pointer.smoothX, pointer.smoothY);
      uniforms.uTime.value = elapsed;
      measure();
      renderer.render(scene, camera);
      if (canvas.style.opacity !== '1') canvas.style.opacity = '1';
    };

    let frame = 0;
    let previous = performance.now();
    let elapsed = 0;

    const loop = (now: number) => {
      const delta = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      elapsed += delta;
      if (!document.hidden) draw(elapsed, delta);
      frame = requestAnimationFrame(loop);
    };

    if (reduceMotion) {
      measure();
      uniforms.uTime.value = 3.2;
      renderer.render(scene, camera);
    } else {
      frame = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (canvas.parentNode === host) host.removeChild(canvas);
    };
  }, []);

  return <div ref={hostRef} aria-hidden className="h-full w-full" />;
}
