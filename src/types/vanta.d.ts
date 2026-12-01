declare module 'vanta/dist/vanta.net.min' {
  export interface VantaNetOptions {
    el: HTMLElement | string;
    THREE?: unknown;
    mouseControls?: boolean;
    touchControls?: boolean;
    gyroControls?: boolean;
    minHeight?: number;
    minWidth?: number;
    scale?: number;
    scaleMobile?: number;
    color?: number;
    backgroundColor?: number;
    backgroundAlpha?: number;
    points?: number;
    maxDistance?: number;
    spacing?: number;
    showDots?: boolean;
  }

  export interface VantaEffectInstance {
    destroy: () => void;
    resize?: () => void;
    setOptions?: (options: Partial<VantaNetOptions>) => void;
  }

  const VantaNet: (options: VantaNetOptions) => VantaEffectInstance;
  export default VantaNet;
}
