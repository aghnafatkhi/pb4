'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { ArrowLeft, Download, RefreshCcw } from 'lucide-react';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '@/lib/photoLayout';
import { getTemplate } from '@/lib/template';
import { PAPER_LIST, type PaperId } from '@/lib/paper';
import { filterOptions, getFilterCSS } from '@/lib/photoFilters';
import { compressScreenshot } from '@/lib/imageUtils';
import { PRESET_OVERLAYS } from '@/lib/templates';
import SupportCard from './SupportCard';

const BASE_COLORS = [
  { hex: '#ffffff', label: 'Putih' },
  { hex: '#f4f4f4', label: 'Abu terang' },
  { hex: '#6f6f6f', label: 'Abu' },
  { hex: '#0a0a0a', label: 'Hitam' },
];

const COUNTDOWN_SECONDS = 3;
const CAPTION = 'text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]';

function gradientDirection(direction: string) {
  if (direction === 'to-r') return 'to right';
  if (direction === 'to-br') return 'to bottom right';
  if (direction === 'to-tr') return 'to top right';
  return 'to bottom';
}

function loadImage(url: string, cache: Map<string, Promise<HTMLImageElement | null>>) {
  let pending = cache.get(url);
  if (!pending) {
    pending = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(img);
      img.src = url;
    });
    cache.set(url, pending);
  }
  return pending;
}

interface SoloStudioProps {
  paperId: PaperId;
  userName: string;
  onExit: () => void;
}

export default function SoloStudio({ paperId, userName, onExit }: SoloStudioProps) {
  const [activePaperId, setActivePaperId] = useState<PaperId>(paperId);
  const paper = getTemplate(activePaperId);
  const frames = paper.slots.length;

  const [phase, setPhase] = useState<'camera' | 'result'>('camera');
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoFilters, setPhotoFilters] = useState<string[]>(() => Array(4).fill('normal'));
  const [activePhoto, setActivePhoto] = useState(0);
  const [themeHex, setThemeHex] = useState('#ffffff');
  const [footerName, setFooterName] = useState('');
  const [footerDate, setFooterDate] = useState('');
  const [showFooterDate, setShowFooterDate] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isShooting, setIsShooting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [supportVisible, setSupportVisible] = useState(false);

  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const photosRef = useRef<string[]>([]);
  const imageCacheRef = useRef<Map<string, Promise<HTMLImageElement | null>>>(new Map());
  const timersRef = useRef<number[]>([]);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    const cache = imageCacheRef.current;
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
      if (intervalRef.current !== null) clearInterval(intervalRef.current);
      cache.clear();
    };
  }, []);

  const queue = useCallback((fn: () => void, delay: number) => {
    const id = window.setTimeout(fn, delay);
    timersRef.current.push(id);
  }, []);

  const compose = useCallback(async () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || photosRef.current.length === 0) return;

    canvas.width = paper.width;
    canvas.height = paper.height;

    const preset = PRESET_OVERLAYS.find((p) => p.hex === themeHex);
    const baseColor = preset?.baseColor || themeHex;
    const gradient = preset?.gradient;

    if (gradient?.enabled && gradient.color2) {
      let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
      if (gradient.direction === 'to-r') x1 = canvas.width;
      else if (gradient.direction === 'to-br') { x1 = canvas.width; y1 = canvas.height; }
      else if (gradient.direction === 'to-tr') { x1 = canvas.width; y0 = canvas.height; }
      else y1 = canvas.height;
      const fill = ctx.createLinearGradient(x0, y0, x1, y1);
      fill.addColorStop(0, baseColor);
      fill.addColorStop(1, gradient.color2);
      ctx.fillStyle = fill;
    } else {
      ctx.fillStyle = baseColor;
    }
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const layerUrls = (preset?.layers || []).map((l) => l.src || '');
    const [photoImgs, layerImgs] = await Promise.all([
      Promise.all(photosRef.current.map((url) => loadImage(url, imageCacheRef.current))),
      Promise.all(layerUrls.map((url) => (url ? loadImage(url, imageCacheRef.current) : Promise.resolve(null)))),
    ]);

    // Isi penuh tiap sel (crop tengah, sedikit ke atas supaya wajah tidak terpotong),
    // supaya jarak antar foto seragam dan tidak ada celah menganggur di tengah.
    const drawCover = (img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      const imgRatio = img.width / img.height;
      const targetRatio = w / h;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;
      if (imgRatio > targetRatio) {
        sw = img.height * targetRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / targetRatio;
        sy = (img.height - sh) * 0.35;
      }
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    };

    const cells = paper.slots;

    photoImgs.slice(0, frames).forEach((img, i) => {
      if (!img) return;
      const cell = cells[i];
      if (!cell) return;
      ctx.filter = getFilterCSS(photoFilters[i] || 'normal');
      drawCover(img, cell.x, cell.y, cell.width, cell.height);
      ctx.filter = 'none';
    });

    const baseLower = String(baseColor).toLowerCase();
    const textColor = baseLower === '#000000' || baseLower === '#0a0a0a' ? '#ffffff' : '#0a0a0a';
    const subColor = baseLower === '#000000' || baseLower === '#0a0a0a' ? '#a0a0a0' : '#6f6f6f';

    const dateStr = (() => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(footerDate)) {
        const [y, m, d] = footerDate.split('-');
        return `${d}.${m}.${y}`;
      }
      return new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).replace(/\//g, '.');
    })();
    const footerTitle = (footerName.trim() || preset?.name || 'FOTOYUK').toUpperCase();

    const titleY = canvas.height - Math.round(paper.footer * 0.56);
    const subY = canvas.height - Math.round(paper.footer * 0.2);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.font = `bold ${paper.fonts.title}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.fillText(footerTitle, canvas.width / 2, titleY);

    ctx.fillStyle = subColor;
    ctx.font = `500 ${paper.fonts.meta}px monospace`;
    ctx.fillText(
      showFooterDate ? `${dateStr} • FOTOYUK` : 'FOTOYUK',
      canvas.width / 2,
      subY
    );

    preset?.layers?.forEach((layer, idx) => {
      if (layer.hidden) return;
      const sizeScale = canvas.width / CANVAS_WIDTH;
      const layerWidth = layer.width * sizeScale;
      const layerHeight = layer.height * sizeScale;
      const anchorRight = layer.x + layer.width / 2 >= CANVAS_WIDTH / 2;
      const layerX = anchorRight ? canvas.width - (CANVAS_WIDTH - layer.x) * sizeScale : layer.x * sizeScale;
      const layerY = layer.y < 200
        ? layer.y * sizeScale
        : canvas.height - (CANVAS_HEIGHT - layer.y) * (canvas.height / CANVAS_HEIGHT);
      const centerX =
        layer.type === 'text' ? canvas.width / 2 : layerX + layerWidth / 2;

      ctx.save();
      if (layer.opacity !== undefined && layer.opacity !== null) {
        ctx.globalAlpha = Number(layer.opacity);
      }
      ctx.translate(centerX, layerY + layerHeight / 2);
      ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);
      if (layer.type === 'text' && layer.text) {
        ctx.fillStyle = layer.color || '#18181B';
        ctx.font = `bold ${Math.round((layer.fontSize || 32) * sizeScale)}px ${layer.fontFamily || 'sans-serif'}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(layer.text, 0, 0);
      } else {
        const img = layerImgs[idx];
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -layerWidth / 2, -layerHeight / 2, layerWidth, layerHeight);
        }
      }
      ctx.restore();
    });
  }, [footerDate, footerName, frames, paper, photoFilters, showFooterDate, themeHex]);

  useEffect(() => {
    if (phase === 'result') void compose();
  }, [phase, photos, compose, activePaperId, photoFilters]);

  const finishShoot = useCallback((next: string[]) => {
    setIsShooting(false);
    setCountdown(null);
    queue(() => setPhase('result'), 650);
    photosRef.current = next;
    setPhotos(next);
  }, [queue]);

  const runPoseRef = useRef<(poseIndex: number) => void>(() => {});

  const runPose = useCallback((poseIndex: number) => {
    let remaining = COUNTDOWN_SECONDS;
    setCountdown(remaining);
    const tick = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setCountdown(remaining);
        return;
      }
      clearInterval(tick);
      intervalRef.current = null;
      setCountdown(0);
      const shot = webcamRef.current?.getScreenshot();
      if (!shot) {
        setIsShooting(false);
        setCountdown(null);
        setCameraError('Kamera belum siap. Coba lagi.');
        return;
      }
      void compressScreenshot(shot).then((photo) => {
        const next = [...photosRef.current, photo];
        photosRef.current = next;
        setPhotos(next);
        setCountdown(null);
        if (next.length >= frames) {
          finishShoot(next);
        } else {
          queue(() => runPoseRef.current(next.length), 900);
        }
      });
    }, 1000);
    intervalRef.current = tick;
  }, [finishShoot, frames, queue]);

  useEffect(() => {
    runPoseRef.current = runPose;
  }, [runPose]);

  const startShoot = () => {
    if (isShooting || !cameraReady) return;
    setIsShooting(true);
    photosRef.current = [];
    setPhotos([]);
    setPhotoFilters(Array(frames).fill('normal'));
    setActivePhoto(0);
    runPose(0);
  };

  const retake = () => {
    photosRef.current = [];
    setPhotos([]);
    setPhotoFilters(Array(frames).fill('normal'));
    setActivePhoto(0);
    setPhase('camera');
    setFooterName('');
    setFooterDate('');
    setShowFooterDate(true);
    setThemeHex('#ffffff');
  };

  const downloadPhoto = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `fotoyuk-solo-${activePaperId}-${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
    setSupportVisible(true);
  };

  const setFilterForPhoto = (filterId: string) => {
    setPhotoFilters((prev) => {
      const next = [...prev];
      next[activePhoto] = filterId;
      return next;
    });
  };

  const swatches = [
    ...BASE_COLORS.map((c) => ({ id: c.hex, hex: c.hex, label: undefined as string | undefined, preset: undefined })),
    ...PRESET_OVERLAYS.map((p) => ({ id: p.id, hex: p.hex, label: p.label, preset: p })),
  ];

  return (
    <div className="app-enter flex min-h-screen flex-col bg-white text-[#0A0A0A]">
      <header>
        <div className="mx-auto flex w-full max-w-[430px] items-center justify-between px-6 pb-2 pt-6">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onExit}
              className="-ml-1 p-1 text-[#0A0A0A] transition-colors hover:text-[#6F6F6F]"
              aria-label="Kembali ke studio"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="text-[18px] font-semibold leading-none">
              {phase === 'camera' ? 'Foto solo' : 'Hasil'}
            </span>
          </div>
          <span className={CAPTION}>{frames} take</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[430px] flex-1 px-6 pb-10 pt-4">
        {phase === 'result' ? (
          <div key="result" className="app-fade">
            <div className="flex justify-center">
              <div
                className="border border-[#D4D4D4] bg-white p-2"
                style={{
                  width: activePaperId === 'strip2r' ? 148 : '100%',
                  maxWidth: activePaperId === 'strip2r' ? 148 : 360,
                }}
              >
                <canvas
                  ref={canvasRef}
                  className="block w-full"
                  style={{ aspectRatio: `${paper.width} / ${paper.height}` }}
                />
              </div>
            </div>

            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Kertas</p>
            <div className="mt-3 flex gap-2">
              {PAPER_LIST.map((item) => {
                const active = activePaperId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePaperId(item.id)}
                    aria-pressed={active}
                    className={`h-9 w-[72px] border text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                        : 'border-[#E4E4E4] bg-white text-[#0A0A0A] hover:border-[#0A0A0A]'
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>

            <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Template</p>
            <div className="mt-3 flex gap-2">
              {swatches.map((bg) => {
                const active = themeHex === bg.hex;
                return (
                  <button
                    key={bg.id}
                    onClick={() => setThemeHex(bg.hex)}
                    aria-pressed={active}
                    title={bg.preset?.name || bg.hex}
                    className={`grid h-9 w-9 shrink-0 place-items-center border transition-colors ${
                      active ? 'border-[#0A0A0A]' : 'border-[#E4E4E4] hover:border-[#0A0A0A]'
                    }`}
                    style={{
                      backgroundColor: bg.preset?.baseColor || bg.hex,
                      backgroundImage:
                        bg.preset?.gradient?.enabled
                          ? `linear-gradient(${gradientDirection(bg.preset.gradient.direction)}, ${bg.preset.baseColor}, ${bg.preset.gradient.color2})`
                          : undefined,
                    }}
                  >
                  </button>
                );
              })}
            </div>

            <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Foto</p>
            <div className="mt-3 flex gap-2">
              {Array.from({ length: frames }).map((_, i) => {
                const active = activePhoto === i;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActivePhoto(i)}
                    aria-pressed={active}
                    aria-label={`Pilih foto ${i + 1}`}
                    className={`relative h-10 w-14 shrink-0 overflow-hidden border bg-[#F4F4F4] ${
                      active ? 'border-[#0A0A0A]' : 'border-[#E4E4E4]'
                    }`}
                  >
                    {photos[i] ? (
                      <img
                        src={photos[i]}
                        alt={`Foto ${i + 1}`}
                        className="h-full w-full object-cover"
                        style={{ filter: getFilterCSS(photoFilters[i] || 'normal') }}
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-[11px] font-semibold text-[#A0A0A0]">
                        {i + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">
              Filter · Foto {activePhoto + 1}
            </p>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {filterOptions.map((f) => {
                const active = (photoFilters[activePhoto] || 'normal') === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setFilterForPhoto(f.id)}
                    aria-pressed={active}
                    className={`h-[38px] w-[76px] shrink-0 border text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                        : 'border-[#E4E4E4] bg-white text-[#0A0A0A] hover:border-[#0A0A0A]'
                    }`}
                  >
                    {f.name}
                  </button>
                );
              })}
            </div>

            <details className="mt-5 border-t border-[#E4E4E4]">
              <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F] marker:hidden hover:text-[#0A0A0A]">
                Teks bawah
                <span className="text-[16px]" aria-hidden="true">+</span>
              </summary>
              <div className="grid grid-cols-2 gap-2 pb-1">
                <input
                  type="text"
                  value={footerName}
                  onChange={(e) => setFooterName(e.target.value.slice(0, 28))}
                  placeholder="Nama"
                  aria-label="Nama pada foto"
                  className="h-10 border border-[#E4E4E4] px-3 text-[12.5px] placeholder:text-[#A0A0A0] focus:border-[#0A0A0A] focus:outline-none"
                />
                <input
                  type="date"
                  value={footerDate}
                  disabled={!showFooterDate}
                  onChange={(e) => setFooterDate(e.target.value)}
                  aria-label="Tanggal pada foto"
                  className="h-10 border border-[#E4E4E4] px-3 text-[12.5px] focus:border-[#0A0A0A] focus:outline-none disabled:opacity-40"
                />
                <label className="col-span-2 flex cursor-pointer select-none items-center gap-1.5 text-[11px] text-[#6F6F6F]">
                  <input
                    type="checkbox"
                    checked={showFooterDate}
                    onChange={(e) => setShowFooterDate(e.target.checked)}
                    className="h-3 w-3 accent-[#0A0A0A]"
                  />
                  Tampilkan tanggal
                </label>
              </div>
            </details>

            <button
              onClick={downloadPhoto}
              className="mt-5 flex h-14 w-full items-center justify-center gap-2 bg-[#0A0A0A] text-[15px] font-semibold text-white transition-[background-color] duration-150 hover:bg-[#1A1A1A]"
            >
              <Download className="h-4 w-4" />
              Unduh {PAPER_LIST.find((p) => p.id === activePaperId)?.name}
            </button>

            <button
              onClick={retake}
              className="mt-4 flex w-full items-center justify-center gap-1.5 text-[12px] text-[#6F6F6F] transition-colors hover:text-[#0A0A0A]"
            >
              <RefreshCcw className="h-3.5 w-3.5" />
              Foto ulang
            </button>

            {supportVisible && (
              <div className="mt-6">
                <SupportCard />
              </div>
            )}
          </div>
        ) : (
          <div key="camera">
            <div
              className="relative overflow-hidden bg-[#0A0A0A]"
              style={{ aspectRatio: '4 / 3' }}
            >
              {cameraError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-8 text-center">
                  <p className="text-[14px] font-semibold text-white">Kamera tidak tersedia</p>
                  <p className="text-[12px] leading-relaxed text-[#A0A0A0]">{cameraError}</p>
                </div>
              ) : (
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  mirrored
                  forceScreenshotSourceSize
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.85}
                  videoConstraints={{ facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }}
                  onUserMedia={() => setCameraReady(true)}
                  onUserMediaError={(err) => {
                    setCameraReady(false);
                    setCameraError(typeof err === 'string' ? err : err.message || 'Error kamera');
                  }}
                  className="h-full w-full object-cover"
                />
              )}

              {!cameraReady && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-8 text-center">
                  <p className="text-[14px] font-semibold text-white">Izinkan akses kamera</p>
                  <p className="text-[12px] leading-relaxed text-[#A0A0A0]">
                    Pilih “Izinkan” pada dialog browser untuk mulai.
                  </p>
                </div>
              )}

              <span className="pointer-events-none absolute left-4 top-4 h-px w-[18px] bg-[#5A5A5A]" aria-hidden="true" />
              <span className="pointer-events-none absolute left-4 top-4 h-[18px] w-px bg-[#5A5A5A]" aria-hidden="true" />
              <span className="pointer-events-none absolute right-4 top-4 h-px w-[18px] bg-[#5A5A5A]" aria-hidden="true" />
              <span className="pointer-events-none absolute right-4 top-4 h-[18px] w-px bg-[#5A5A5A]" aria-hidden="true" />
              <span className="pointer-events-none absolute bottom-4 left-4 h-px w-[18px] bg-[#5A5A5A]" aria-hidden="true" />
              <span className="pointer-events-none absolute bottom-4 left-4 h-[18px] w-px bg-[#5A5A5A]" aria-hidden="true" />
              <span className="pointer-events-none absolute bottom-4 right-4 h-px w-[18px] bg-[#5A5A5A]" aria-hidden="true" />
              <span className="pointer-events-none absolute bottom-4 right-4 h-[18px] w-px bg-[#5A5A5A]" aria-hidden="true" />

              {countdown !== null && countdown > 0 && (
                <div className="absolute inset-0 grid place-items-center bg-black/30">
                  <span key={countdown} className="app-pop text-[96px] font-semibold leading-none text-white">
                    {countdown}
                  </span>
                </div>
              )}

              {countdown === 0 && <div className="absolute inset-0 bg-white" />}

              {isShooting && (
                <div className="absolute bottom-4 left-4 flex items-center gap-1.5">
                  {Array.from({ length: frames }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-[3px] w-6 ${i < photos.length ? 'bg-white' : 'bg-[#3A3A3A]'}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              {Array.from({ length: frames }).map((_, i) => (
                <div
                  key={i}
                  className={`relative h-9 w-12 shrink-0 overflow-hidden border ${
                    photos[i] ? 'border-[#0A0A0A]' : 'border-[#E4E4E4]'
                  } bg-[#F4F4F4]`}
                >
                  {photos[i] ? (
                    <img src={photos[i]} alt={`Take ${i + 1}`} className="h-full w-full object-cover" />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-[11px] font-semibold text-[#A0A0A0]">
                      {i + 1}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={startShoot}
              disabled={!cameraReady || Boolean(cameraError) || isShooting}
              className="mt-4 flex h-14 w-full items-center justify-center gap-2 bg-[#0A0A0A] text-[15px] font-semibold text-white transition-[background-color] duration-150 hover:bg-[#1A1A1A] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg viewBox="0 0 10 12" className="h-3 w-2.5 fill-white" aria-hidden="true">
                <path d="M0 0l10 6-10 6z" />
              </svg>
              {isShooting ? `Take ${Math.min(photos.length + 1, frames)} dari ${frames}` : `Mulai · ${frames} take`}
            </button>

            <p className="mt-4 text-[11px] text-[#6F6F6F]">
              {userName} · {PAPER_LIST.find((p) => p.id === activePaperId)?.label} · {frames} foto
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
