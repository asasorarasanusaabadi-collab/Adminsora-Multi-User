import React, { useEffect, useRef, useState } from 'react';
import { Camera, Keyboard, QrCode, X } from 'lucide-react';

interface BarcodeDetectorResultLike {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResultLike[]>;
}

interface BarcodeDetectorConstructorLike {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onDetected
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [detectorSupported, setDetectorSupported] = useState(true);
  const [isStarting, setIsStarting] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setManualCode('');
      setCameraError('');
      return;
    }

    let cancelled = false;
    let intervalId: number | null = null;
    let hasHandled = false;

    const startScanner = async () => {
      setCameraError('');
      const DetectorCtor = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructorLike })
        .BarcodeDetector;
      setDetectorSupported(Boolean(DetectorCtor));

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Akses kamera tidak tersedia di browser ini. Gunakan input manual atau scanner USB di bawah.'
        );
        return;
      }

      setIsStarting(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setIsStarting(false);

        if (!DetectorCtor) {
          setCameraError(
            'Browser belum mendukung deteksi BarcodeDetector otomatis. Arahkan lalu ketik kode secara manual di bawah.'
          );
          return;
        }

        const detector = new DetectorCtor({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e', 'itf']
        });

        intervalId = window.setInterval(async () => {
          if (cancelled || hasHandled || !videoRef.current) return;
          if (videoRef.current.readyState < 2) return;
          try {
            const results = await detector.detect(videoRef.current);
            const firstCode = results?.[0]?.rawValue?.trim();
            if (firstCode) {
              hasHandled = true;
              stopCamera();
              onDetected(firstCode);
              onClose();
            }
          } catch {
            // ignore transient frame read errors
          }
        }, 160);
      } catch (err: any) {
        setIsStarting(false);
        setCameraError(
          err?.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Aktifkan izin kamera pada browser atau ketik kode barcode secara manual.'
            : 'Kamera gagal dibuka. Pastikan perangkat memiliki kamera belakang atau gunakan input manual.'
        );
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      if (intervalId !== null) window.clearInterval(intervalId);
      stopCamera();
    };
  }, [isOpen, onClose, onDetected]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    stopCamera();
    onDetected(cleaned);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan Barcode Produk"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Scan Barcode / SKU
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Arahkan kamera ke barcode kemasan produk
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Tutup scanner"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3] flex items-center justify-center border border-slate-800">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {isStarting && (
              <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white gap-2">
                <Camera className="w-7 h-7 animate-pulse text-emerald-400" />
                <span className="text-xs font-semibold">Mengaktifkan kamera...</span>
              </div>
            )}
            {!cameraError && !isStarting && detectorSupported && (
              <div className="pointer-events-none absolute inset-6 border-2 border-emerald-400/80 rounded-2xl shadow-[0_0_0_999px_rgba(2,6,23,0.35)] flex items-end justify-center pb-2">
                <span className="text-[10px] font-bold bg-slate-950/70 text-emerald-300 px-2.5 py-0.5 rounded-full">
                  Posisikan barcode di dalam kotak
                </span>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              {cameraError}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-emerald-600" /> Input Manual / Scanner USB
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Ketik barcode atau SKU (mis. 8990001000011)"
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-base sm:text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold text-xs cursor-pointer shrink-0"
              >
                Cari
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
