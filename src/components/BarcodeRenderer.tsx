import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeRendererProps {
  value: string;
  width?: number;
  height?: number;
  displayValue?: boolean;
  fontSize?: number;
  margin?: number;
  className?: string;
  lineColor?: string;
}

export const BarcodeRenderer: React.FC<BarcodeRendererProps> = ({
  value,
  width = 1.3,
  height = 28,
  displayValue = false,
  fontSize = 9,
  margin = 0,
  className = 'w-full max-w-full',
  lineColor = '#0f172a'
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (svgRef.current && value) {
      try {
        JsBarcode(svgRef.current, value, {
          format: 'CODE128',
          width,
          height,
          displayValue,
          fontSize,
          font: 'monospace',
          margin,
          lineColor,
          background: 'transparent'
        });
      } catch (err) {
        console.warn('[BarcodeRenderer] Failed to render barcode:', err);
      }
    }
  }, [value, width, height, displayValue, fontSize, margin, lineColor]);

  return <svg ref={svgRef} className={className} />;
};
