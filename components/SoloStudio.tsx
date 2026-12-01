'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { ArrowLeft, Download, RefreshCcw } from 'lucide-react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  computeGrid,
  getSoloPaper,
  type FrameLayout,
} from '@/lib/photoLayout';
import { filterOptions, getFilterCSS, swatchTextColor } from '@/lib/photoFilters';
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
  layout: FrameLayout;
  userName: string;
  onExit: () => void;
}

export default function SoloStudio({ layout, userName, onExit }: SoloStudioProps) {
  const paper = getSoloPaper(layout);
  const frames = paper.columns * paper.rows;

  const [phase, setPhase] = useState<'camera' | 'result'>('camera');
  const [photos, setPhotos] = useState<string[]>([]);
  const [filterId, setFilterId] = useState('normal');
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

    const cells = computeGrid(
      canvas.width,
      canvas.height - paper.footer,
      paper.columns,
      paper.rows,
      paper.gap
    );

    ctx.filter = getFilterCSS(filterId);
    photoImgs.slice(0, frames).forEach((img, i) => {
      if (!img) return;
      const cell = cells[i];
      if (!cell) return;
      drawCover(img, cell.x, cell.y, cell.width, cell.height);
    });
    ctx.filter = 'none';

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
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(footerTitle, canvas.width / 2, titleY);

    ctx.fillStyle = subColor;
    ctx.font = '500 12px monospace';
    ctx.fillText(
      showFooterDate ? `${dateStr} • FOTOYUK` : 'FOTOYUK',
      canvas.width / 2,
      subY
    );

    preset?.layers?.forEach((layer, idx) => {
      if (layer.hidden) return;
      const layerScale = layer.y < 200 ? 1 : canvas.height / CANVAS_HEIGHT;
      const layerWidth = layer.width * layerScale;
      const layerHeight = layer.height * layerScale;
      const anchorRight = layer.x + layer.width / 2 >= CANVAS_WIDTH / 2;
      const layerX = anchorRight ? canvas.width - (CANVAS_WIDTH - layer.x) : layer.x;
      const layerY = layer.y < 200 ? layer.y : canvas.height - (CANVAS_HEIGHT - layer.y);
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
        ctx.font = `bold ${Math.round((layer.fontSize || 32) * layerScale)}px ${layer.fontFamily || 'sans-serif'}`;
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
  }, [filterId, footerDate, footerName, frames, paper, showFooterDate, themeHex]);

  useEffect(() => {
    if (phase === 'result') void compose();
  }, [phase, photos, compose]);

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
    runPose(0);
  };

  const retake = () => {
    photosRef.current = [];
    setPhotos([]);
    setPhase('camera');
    setFooterName('');
    setFooterDate('');
    setShowFooterDate(true);
    setThemeHex('#ffffff');
    setFilterId('normal');
  };

  const downloadPhoto = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `fotoyuk-solo-${paper.id.toLowerCase()}-${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
    setSupportVisible(true);
  };

  const filterChips = (
    <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
      {filterOptions.map((f) => {
        const active = filterId === f.id;
        return (
          <button
            key={f.id}
            onClick={() => setFilterId(f.id)}
            aria-pressed={active}
            disabled={isShooting}
            className={`h-10 shrink-0 rounded border px-3 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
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
  );

  return (
    <div className="app-enter flex min-h-screen flex-col bg-white text-[#0A0A0A]">
      <header className="border-b border-[#E4E4E4]">
        <div className="mx-auto flex h-14 w-full max-w-[430px] items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onExit}
              className="-ml-1 p-1 text-[#6F6F6F] transition-colors hover:text-[#0A0A0A]"
              aria-label="Kembali ke studio"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="text-[18px] font-semibold">Foto solo</span>
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6F6F6F]">
            {frames} take
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[430px] flex-1 px-5 pb-16 pt-6">
        {phase === 'result' ? (
          <div key="result" className="app-fade">
            <div className="rounded border border-[#E4E4E4] bg-white p-3">
              <canvas
                ref={canvasRef}
                className="block w-full"
                style={{ aspectRatio: `${paper.width} / ${paper.height}` }}
              />
            </div>

            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Filter</p>
            {filterChips}

            <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Warna kertas</p>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {[
                ...BASE_COLORS.map((c) => ({ id: c.hex, hex: c.hex, label: undefined as string | undefined, preset: undefined })),
                ...PRESET_OVERLAYS.map((p) => ({ id: p.id, hex: p.hex, label: p.label, preset: p })),
              ].map((bg) => {
                const active = themeHex === bg.hex;
                return (
                  <button
                    key={bg.id}
                    onClick={() => setThemeHex(bg.hex)}
                    aria-pressed={active}
                    title={bg.preset?.name || bg.hex}
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded border transition-colors ${
                      active ? 'border-[#0A0A0A] ring-1 ring-[#0A0A0A]' : 'border-[#E4E4E4] hover:border-[#0A0A0A]'
                    }`}
                    style={{
                      backgroundColor: bg.preset?.baseColor || bg.hex,
                      backgroundImage:
                        bg.preset?.gradient?.enabled
                          ? `linear-gradient(${gradientDirection(bg.preset.gradient.direction)}, ${bg.preset.baseColor}, ${bg.preset.gradient.color2})`
                          : undefined,
                    }}
                  >
                    {bg.label ? (
                      <span
                        className="text-[7.5px] font-bold uppercase leading-none tracking-wide"
                        style={{ color: swatchTextColor(bg.preset?.baseColor || bg.hex) }}
                      >
                        {bg.label.slice(0, 4)}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Teks di bawah foto</p>
              <label className="flex cursor-pointer select-none items-center gap-1.5 text-[11px] text-[#6F6F6F]">
                <input
                  type="checkbox"
                  checked={showFooterDate}
                  onChange={(e) => setShowFooterDate(e.target.checked)}
                  className="h-3 w-3 accent-[#0A0A0A]"
                />
                Tanggal
              </label>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <input
                type="text"
                value={footerName}
                onChange={(e) => setFooterName(e.target.value.slice(0, 28))}
                placeholder="Nama"
                aria-label="Nama pada foto"
                className="h-10 rounded border border-[#E4E4E4] px-3 text-[12.5px] placeholder:text-[#A0A0A0] focus:border-[#0A0A0A] focus:outline-none"
              />
              <input
                type="date"
                value={footerDate}
                disabled={!showFooterDate}
                onChange={(e) => setFooterDate(e.target.value)}
                aria-label="Tanggal pada foto"
                className="h-10 rounded border border-[#E4E4E4] px-3 text-[12.5px] focus:border-[#0A0A0A] focus:outline-none disabled:opacity-40"
              />
            </div>

            <div className="mt-6 flex gap-2">
              <button
                onClick={downloadPhoto}
                className="flex h-12 flex-[2] items-center justify-center gap-2 rounded bg-[#0A0A0A] text-[14px] font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#1A1A1A] active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Unduh
              </button>
              <button
                onClick={retake}
                className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded border border-[#0A0A0A] text-[13px] font-semibold transition-colors hover:bg-[#0A0A0A] hover:text-white"
              >
                <RefreshCcw className="h-3.5 w-3.5" />
                Ulang
              </button>
            </div>

            {supportVisible && (
              <div className="mt-6">
                <SupportCard />
              </div>
            )}

            <p className="mt-5 text-[11px] text-[#6F6F6F]">Diproses di perangkat ini</p>
          </div>
        ) : (
          <div key="camera">
            <div className="relative overflow-hidden rounded bg-[#0A0A0A]" style={{ aspectRatio: '4 / 3' }}>
              {cameraError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#0A0A0A] px-8 text-center">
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
                  style={{ filter: getFilterCSS(filterId) }}
                />
              )}

              {!cameraReady && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0A0A0A] px-8 text-center">
                  <p className="text-[14px] font-semibold text-white">Izinkan akses kamera</p>
                  <p className="text-[12px] leading-relaxed text-[#A0A0A0]">
                    Pilih “Izinkan” pada dialog browser untuk mulai.
                  </p>
                </div>
              )}

              {countdown !== null && countdown > 0 && (
                <div className="absolute inset-0 grid place-items-center bg-black/30">
                  <span key={countdown} className="app-pop text-[96px] font-semibold leading-none text-white">
                    {countdown}
                  </span>
                </div>
              )}

              {countdown === 0 && <div className="absolute inset-0 bg-white" />}

              {isShooting && (
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                  {Array.from({ length: frames }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-[3px] w-6 ${i < photos.length ? 'bg-white' : 'bg-white/25'}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              )}
            </div>

            <div
              className="mt-3 grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${paper.columns}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: frames }).map((_, i) => (
                <div key={i} className="relative aspect-[4/3] flex-1 overflow-hidden rounded border border-[#E4E4E4] bg-[#F4F4F4]">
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

            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Filter</p>
            {filterChips}

            <button
              onClick={startShoot}
              disabled={!cameraReady || Boolean(cameraError) || isShooting}
              className="mt-7 h-14 w-full rounded bg-[#0A0A0A] text-[15px] font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#1A1A1A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isShooting ? `Take ${Math.min(photos.length + 1, frames)} dari ${frames}` : `Mulai · ${frames} take`}
            </button>

            <p className="mt-3 text-center text-[11px] text-[#6F6F6F]">Hitung mundur 3 detik per take</p>
          </div>
        )}
      </main>
    </div>
  );
}
