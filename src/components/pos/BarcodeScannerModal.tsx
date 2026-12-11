import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Camera, Flashlight, Keyboard, QrCode, RefreshCw, SwitchCamera, X } from 'lucide-react';

interface BarcodeDetectorResultLike {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResultLike[]>;
}

interface BarcodeDetectorConstructorLike {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

function createZxingReader(): BrowserMultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.ITF,
    BarcodeFormat.QR_CODE
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints);
}

async function openPreferredCameraStream(
  facingMode: 'environment' | 'user'
): Promise<MediaStream> {
  const attempts: MediaStreamConstraints[] = [
    {
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    },
    {
      video: { facingMode },
      audio: false
    },
    {
      video: true,
      audio: false
    }
  ];

  let lastError: unknown;
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err: any) {
      lastError = err;
      // Do not retry different constraints when permission was explicitly denied
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        throw err;
      }
    }
  }
  throw lastError;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onDetected
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const zxingReaderRef = useRef<BrowserMultiFormatReader | null>(null);

  const onCloseRef = useRef(onClose);
  const onDetectedRef = useRef(onDetected);
  onCloseRef.current = onClose;
  onDetectedRef.current = onDetected;

  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [isPermissionDenied, setIsPermissionDenied] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [retryToken, setRetryToken] = useState(0);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [isDecodingPhoto, setIsDecodingPhoto] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setTorchSupported(false);
    setTorchEnabled(false);
  }, []);

  const handleCodeFound = useCallback(
    (code: string) => {
      const cleaned = code.trim();
      if (!cleaned) return;
      stopCamera();
      onDetectedRef.current(cleaned);
      onCloseRef.current();
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setManualCode('');
      setCameraError('');
      setIsPermissionDenied(false);
      return;
    }

    let cancelled = false;
    let intervalId: number | null = null;
    let hasHandled = false;

    const startScanner = async () => {
      setCameraError('');
      setIsPermissionDenied(false);
      setCameraActive(false);

      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setCameraError(
          'Kamera HP membutuhkan koneksi HTTPS yang aman. Gunakan tombol "Foto Barcode via Kamera HP" atau input manual di bawah.'
        );
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Browser ini memblokir akses kamera langsung. Gunakan tombol "Foto Barcode via Kamera HP" atau input manual di bawah.'
        );
        return;
      }

      setIsStarting(true);
      try {
        const stream = await openPreferredCameraStream(facingMode);

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        const caps =
          videoTrack && typeof videoTrack.getCapabilities === 'function'
            ? (videoTrack.getCapabilities() as MediaTrackCapabilities & { torch?: boolean })
            : undefined;
        setTorchSupported(Boolean(caps?.torch));

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play().catch(() => undefined);
        }

        setIsStarting(false);
        setCameraActive(true);

        const DetectorCtor = (
          window as unknown as { BarcodeDetector?: BarcodeDetectorConstructorLike }
        ).BarcodeDetector;
        const nativeDetector = DetectorCtor
          ? new DetectorCtor({
              formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e', 'itf']
            })
          : null;

        if (!zxingReaderRef.current) {
          zxingReaderRef.current = createZxingReader();
        }

        if (!canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
        }

        intervalId = window.setInterval(async () => {
          if (cancelled || hasHandled || !videoRef.current) return;
          const video = videoRef.current;
          if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) return;

          // 1. Try fast native BarcodeDetector when supported
          if (nativeDetector) {
            try {
              const results = await nativeDetector.detect(video);
              const firstCode = results?.[0]?.rawValue?.trim();
              if (firstCode && !hasHandled) {
                hasHandled = true;
                handleCodeFound(firstCode);
                return;
              }
            } catch {
              // Fall through to ZXing frame decode
            }
          }

          // 2. Universal fallback via ZXing (works on iOS Safari, Firefox & WebViews)
          try {
            const canvas = canvasRef.current;
            const reader = zxingReaderRef.current;
            if (!canvas || !reader) return;
            const maxDim = 960;
            const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
            canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
            canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) return;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const result = reader.decodeFromCanvas(canvas);
            const text = result?.getText()?.trim();
            if (text && !hasHandled) {
              hasHandled = true;
              handleCodeFound(text);
            }
          } catch {
            // No barcode found in this frame yet
          }
        }, 180);
      } catch (err: any) {
        if (cancelled) return;
        setIsStarting(false);
        setCameraActive(false);

        const errName = err?.name || '';
        const denied =
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errName === 'SecurityError';
        setIsPermissionDenied(denied);

        if (denied) {
          setCameraError(
            'Izin kamera ditolak oleh browser/HP. Aktifkan izin Kamera di pengaturan situs browser (ikon gembok di sebelah alamat web), lalu tekan "Coba Lagi". Atau gunakan tombol "Foto Barcode via Kamera HP" di bawah.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError(
            'Kamera tidak ditemukan pada perangkat ini. Gunakan tombol "Foto Barcode via Kamera HP" atau input manual.'
          );
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setCameraError(
            'Kamera sedang dipakai oleh aplikasi lain. Tutup aplikasi lain lalu tekan "Coba Lagi".'
          );
        } else {
          setCameraError(
            'Kamera langsung gagal dibuka. Tekan "Coba Lagi" atau gunakan tombol "Foto Barcode via Kamera HP".'
          );
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      if (intervalId !== null) window.clearInterval(intervalId);
      stopCamera();
    };
  }, [isOpen, facingMode, retryToken, stopCamera, handleCodeFound]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (!track) return;
    const next = !torchEnabled;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet]
      });
      setTorchEnabled(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handlePhotoCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsDecodingPhoto(true);
    setCameraError('');
    const objectUrl = URL.createObjectURL(file);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Gagal membaca foto.'));
        el.src = objectUrl;
      });

      const canvas = document.createElement('canvas');
      const maxDim = 1400;
      const srcW = img.naturalWidth || img.width || 800;
      const srcH = img.naturalHeight || img.height || 600;
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      canvas.width = Math.max(1, Math.round(srcW * scale));
      canvas.height = Math.max(1, Math.round(srcH * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }

      // 1. Try native BarcodeDetector if available
      const DetectorCtor = (
        window as unknown as { BarcodeDetector?: BarcodeDetectorConstructorLike }
      ).BarcodeDetector;
      if (DetectorCtor) {
        try {
          const detector = new DetectorCtor({
            formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e', 'itf']
          });
          const res = await detector.detect(canvas);
          const code = res?.[0]?.rawValue?.trim();
          if (code) {
            handleCodeFound(code);
            return;
          }
        } catch {
          // continue to ZXing
        }
      }

      // 2. Decode with ZXing
      if (!zxingReaderRef.current) {
        zxingReaderRef.current = createZxingReader();
      }
      const zxingResult = zxingReaderRef.current.decodeFromCanvas(canvas);
      const detected = zxingResult?.getText()?.trim();
      if (detected) {
        handleCodeFound(detected);
        return;
      }

      setCameraError(
        'Barcode tidak terbaca di foto. Pastikan garis barcode terlihat jelas, tidak buram, dan cukup cahaya.'
      );
    } catch {
      setCameraError(
        'Barcode belum terbaca dari foto. Coba foto lebih dekat & fokus, atau ketik kode di bawah.'
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
      setIsDecodingPhoto(false);
    }
  };

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    handleCodeFound(cleaned);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan Barcode Produk"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md max-h-[94vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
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
                Arahkan kamera HP ke barcode kemasan produk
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

        <div className="p-4 overflow-y-auto space-y-3.5">
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3] flex items-center justify-center border border-slate-800">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {isStarting && (
              <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white gap-2">
                <Camera className="w-7 h-7 animate-pulse text-emerald-400" />
                <span className="text-xs font-semibold">Mengaktifkan kamera HP...</span>
              </div>
            )}
            {cameraActive && !cameraError && !isStarting && (
              <>
                <div className="pointer-events-none absolute inset-6 border-2 border-emerald-400/80 rounded-2xl shadow-[0_0_0_999px_rgba(2,6,23,0.35)] flex items-end justify-center pb-2">
                  <span className="text-[10px] font-bold bg-slate-950/70 text-emerald-300 px-2.5 py-0.5 rounded-full">
                    Posisikan barcode di dalam kotak
                  </span>
                </div>
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                  {torchSupported && (
                    <button
                      type="button"
                      onClick={handleToggleTorch}
                      aria-label="Nyalakan senter kamera"
                      className={`min-h-[36px] min-w-[36px] px-2.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        torchEnabled
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-900/75 text-white border border-white/15'
                      }`}
                    >
                      <Flashlight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                    }
                    aria-label="Ganti kamera depan atau belakang"
                    className="min-h-[36px] px-2.5 rounded-xl bg-slate-900/75 text-white border border-white/15 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" />
                    <span>{facingMode === 'environment' ? 'Belakang' : 'Depan'}</span>
                  </button>
                </div>
              </>
            )}
            {!cameraActive && !isStarting && (
              <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-4 text-center gap-3">
                <Camera className="w-9 h-9 text-amber-400" />
                <p className="text-xs font-bold text-slate-200 max-w-[260px]">
                  {isPermissionDenied
                    ? 'Akses kamera langsung ditolak oleh browser/izin situs.'
                    : 'Kamera langsung belum aktif.'}
                </p>
                <button
                  type="button"
                  onClick={() => setRetryToken((prev) => prev + 1)}
                  className="min-h-[40px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Coba Aktifkan Kamera Lagi</span>
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 leading-relaxed space-y-2">
              <p>{cameraError}</p>
              {isPermissionDenied && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Tip Chrome/Safari HP: ketuk ikon <b>gembok / pengaturan situs</b> di sebelah URL atas → pilih <b>Izin / Camera → Izinkan</b>, lalu tekan <b>Coba Aktifkan Kamera Lagi</b>.
                </p>
              )}
            </div>
          )}

          {/* Fallback Photo Scan via Native Phone Camera App (works even if live stream is blocked) */}
          <div className="flex items-center gap-2">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoCapture}
              className="hidden"
            />
            <button
              type="button"
              disabled={isDecodingPhoto}
              onClick={() => photoInputRef.current?.click()}
              className="w-full min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
            >
              <Camera className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {isDecodingPhoto
                  ? 'Membaca barcode dari foto...'
                  : 'Foto Barcode via Kamera HP (Alternatif)'}
              </span>
            </button>
          </div>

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
