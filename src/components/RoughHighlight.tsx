import React, { useEffect, useRef } from 'react';
import { annotate } from 'rough-notation';

type AnnotationType =
  | 'underline'
  | 'box'
  | 'circle'
  | 'highlight'
  | 'strike-through'
  | 'crossed-off'
  | 'bracket';
type AnnotationInstance = ReturnType<typeof annotate>;

interface RoughHighlightProps {
  children: React.ReactNode;
  type?: AnnotationType;
  color?: string;
  strokeWidth?: number;
  padding?: number | [number, number];
  animationDuration?: number;
  iterations?: number;
  multiline?: boolean;
  delay?: number;
  className?: string;
}

export function RoughHighlight({
  children,
  type = 'underline',
  color = '#f47b20',
  strokeWidth = 2.5,
  padding = 2,
  animationDuration = 750,
  iterations = 2,
  multiline = true,
  delay = 120,
  className = ''
}: RoughHighlightProps) {
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = spanRef.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let annotation: AnnotationInstance | null = null;
    let timerId: number | undefined;
    let hasShown = false;

    const createAndShow = () => {
      if (hasShown || !el) return;
      hasShown = true;

      annotation = annotate(el, {
        type,
        color,
        strokeWidth,
        padding,
        animationDuration: prefersReduced ? 0 : animationDuration,
        animate: !prefersReduced,
        iterations,
        multiline
      });

      if (delay > 0 && !prefersReduced) {
        timerId = window.setTimeout(() => {
          annotation?.show();
        }, delay);
      } else {
        annotation.show();
      }
    };

    if (typeof IntersectionObserver === 'undefined') {
      createAndShow();
      return () => {
        if (timerId !== undefined) window.clearTimeout(timerId);
        annotation?.remove();
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            createAndShow();
            observer.disconnect();
          }
        });
      },
      {
        threshold: 0.35,
        rootMargin: '0px 0px -32px 0px'
      }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      if (annotation) {
        annotation.remove();
        annotation = null;
      }
    };
  }, [type, color, strokeWidth, padding, animationDuration, iterations, multiline, delay]);

  return (
    <span ref={spanRef} className={`inline ${className}`}>
      {children}
    </span>
  );
};
