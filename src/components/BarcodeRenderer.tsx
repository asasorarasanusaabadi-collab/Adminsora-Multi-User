import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeRendererProps {
  value: string;
  format?: 'CODE128' | 'EAN13' | 'AUTO';
  width?: number;
  height?: number;
  displayValue?: boolean;
  fontSize?: number;
  margin?: number;
  className?: string;
  lineColor?: string;
}

function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(code[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  return (10 - (sum % 10)) % 10 === Number(code[12]);
}

export const BarcodeRenderer: React.FC<BarcodeRendererProps> = ({
  value,
  format = 'CODE128',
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
      const resolvedFormat =
        format === 'AUTO'
          ? isValidEan13(value.trim())
            ? 'EAN13'
            : 'CODE128'
          : format;
      try {
        JsBarcode(svgRef.current, value.trim(), {
          format: resolvedFormat,
          width,
          height,
          displayValue,
          fontSize,
          font: 'monospace',
          margin,
          lineColor,
          background: 'transparent'
        });
      } catch {
        try {
          JsBarcode(svgRef.current, value.trim(), {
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
    }
  }, [value, format, width, height, displayValue, fontSize, margin, lineColor]);

  return <svg ref={svgRef} className={className} />;
};
