import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import NET, { VantaEffectInstance } from 'vanta/dist/vanta.net.min';

interface VantaHeroBackgroundProps {
  className?: string;
}

export const VantaHeroBackground: React.FC<VantaHeroBackgroundProps> = ({
  className = ''
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    // Lightweight WebGL probe to prevent crashes on environments without WebGL
    try {
      const testCanvas = document.createElement('canvas');
      const gl =
        testCanvas.getContext('webgl2') ||
        testCanvas.getContext('webgl') ||
        testCanvas.getContext('experimental-webgl');
      if (!gl) return;
    } catch {
      return;
    }

    // Bridge Three.js >= r152 with Vanta's legacy THREE.VertexColors check
    // Use plain object spread (not Object.create(THREE)) because ES Module Namespace objects are non-extensible/immutable
    const threeCompat = { ...THREE, VertexColors: true };

    let vantaEffect: VantaEffectInstance | null = null;
    let currentMobileMode = window.innerWidth < 768;

    const initVanta = (isMobile: boolean) => {
      try {
        if (vantaEffect) {
          vantaEffect.destroy();
          vantaEffect = null;
        }

        vantaEffect = NET({
          el,
          THREE: threeCompat,
          mouseControls: !isMobile,
          touchControls: false,
          gyroControls: false,
          minHeight: 200,
          minWidth: 200,
          scale: 1.0,
          scaleMobile: 1.0,
          // Brand primary Emerald/Teal accent over deep MinSora forest emerald
          color: 0x14b8a6,
          backgroundColor: 0x053522,
          // Lower point density on mobile (<768px) for smooth performance & battery efficiency
          points: isMobile ? 5.0 : 11.0,
          maxDistance: isMobile ? 15.0 : 22.0,
          spacing: isMobile ? 24.0 : 16.0,
          showDots: true
        });
      } catch (err) {
        console.warn('[VantaHeroBackground] Fallback to CSS gradient:', err);
      }
    };

    initVanta(currentMobileMode);

    const handleResize = () => {
      const nextMobileMode = window.innerWidth < 768;
      if (nextMobileMode !== currentMobileMode) {
        currentMobileMode = nextMobileMode;
        initVanta(nextMobileMode);
      } else {
        vantaEffect?.resize?.();
      }
    };

    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('resize', handleResize);
      if (vantaEffect) {
        vantaEffect.destroy();
        vantaEffect = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    />
  );
};
