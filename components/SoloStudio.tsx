'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { ArrowLeft, Download, RefreshCcw } from 'lucide-react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  getSoloPaper,
  type FrameLayout,
} from '@/lib/photoLayout';
import { filterOptions, getFilterCSS, swatchTextColor } from '@/lib/photoFilters';
import { compressScreenshot } from '@/lib/imageUtils';
import { PRESET_OVERLAYS } from '@/lib/templates';
import SupportCard from './SupportCard';

const BASE_COLORS = [
  { hex: '#ffffff', label: 'Putih' },
  { hex: '#000000', label: 'Hitam' },
  { hex: '#f3eee3', label: 'Krem' },
  { hex: '#dbe0cf', label: 'Sage' },
  { hex: '#e8dfca', label: 'Pasir' },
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

    const drawContain = (img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      const scale = Math.min(w / img.width, h / img.height);
      const drawWidth = img.width * scale;
      const drawHeight = img.height * scale;
      ctx.drawImage(img, x + (w - drawWidth) / 2, y + (h - drawHeight) / 2, drawWidth, drawHeight);
    };

    const contentWidth = canvas.width - paper.padding * 2;
    const contentHeight = canvas.height - paper.padding - paper.footer;
    const cellWidth = (contentWidth - paper.gap * (paper.columns - 1)) / paper.columns;
    const cellHeight = (contentHeight - paper.gap * (paper.rows - 1)) / paper.rows;

    ctx.filter = getFilterCSS(filterId);
    photoImgs.slice(0, frames).forEach((img, i) => {
      if (!img) return;
      const col = i % paper.columns;
      const row = Math.floor(i / paper.columns);
      const x = paper.padding + col * (cellWidth + paper.gap);
      const y = paper.padding + row * (cellHeight + paper.gap);
      drawContain(img, x, y, cellWidth, cellHeight);
    });
    ctx.filter = 'none';

    const baseLower = String(baseColor).toLowerCase();
    const textColor = baseLower === '#000000' ? '#ffffff' : '#2a251f';
    const subColor = baseLower === '#000000' ? '#a1a1aa' : '#6e675c';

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

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 w-full max-w-[440px] items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onExit}
              className="-ml-1 p-1 text-muted transition-colors hover:text-ink"
              aria-label="Kembali ke studio"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-[15px] font-bold tracking-tight">Foto solo</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              {paper.id} · {frames} pose
            </span>
          </div>
          <span className="font-mono text-[10.5px] text-muted">{userName}</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[440px] flex-1 px-5 pb-16 pt-6">
        {phase === 'result' ? (
          <div>
            <div className="border border-ink/20 bg-white p-2.5 shadow-[0_24px_50px_-30px_rgba(42,37,31,0.5)]">
              <canvas
                ref={canvasRef}
                className="block w-full"
                style={{ aspectRatio: `${paper.width} / ${paper.height}` }}
              />
            </div>

            <div className="mt-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Filter</p>
              <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
                {filterOptions.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFilterId(f.id)}
                    aria-pressed={filterId === f.id}
                    className={`shrink-0 border px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors ${
                      filterId === f.id
                        ? 'border-ink bg-ink text-paper'
                        : 'border-line text-muted hover:border-ink/50 hover:text-ink'
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Warna kertas</p>
              <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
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
                      className={`grid h-8 w-8 shrink-0 place-items-center border transition-transform ${
                        active ? 'border-ink ring-1 ring-ink' : 'border-line hover:-translate-y-0.5'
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
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Teks di bawah foto</p>
                <label className="flex cursor-pointer select-none items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                  <input
                    type="checkbox"
                    checked={showFooterDate}
                    onChange={(e) => setShowFooterDate(e.target.checked)}
                    className="h-3 w-3 accent-[#2a251f]"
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
                  className="h-10 border border-line bg-white px-3 text-[12.5px] focus:border-ink focus:outline-none"
                />
                <input
                  type="date"
                  value={footerDate}
                  disabled={!showFooterDate}
                  onChange={(e) => setFooterDate(e.target.value)}
                  aria-label="Tanggal pada foto"
                  className="h-10 border border-line bg-white px-3 text-[12.5px] focus:border-ink focus:outline-none disabled:opacity-40"
                />
              </div>
            </div>

            <div className="mt-6 flex gap-2">
              <button
                onClick={downloadPhoto}
                className="flex h-12 flex-1 items-center justify-center gap-2 bg-accent text-[13.5px] font-semibold text-white shadow-[4px_4px_0_#2a251f] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#2a251f]"
              >
                <Download className="h-4 w-4" />
                Unduh foto
              </button>
              <button
                onClick={retake}
                className="flex h-12 items-center justify-center gap-1.5 border border-ink px-4 text-[13px] font-semibold transition-colors hover:bg-ink hover:text-paper"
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

            <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Diproses di perangkat ini
            </p>
          </div>
        ) : (
          <div>
            <div className="relative overflow-hidden border border-ink/20 bg-ink" style={{ aspectRatio: '4 / 3' }}>
              {cameraError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-paper px-8 text-center">
                  <p className="font-display text-[14px] font-bold">Kamera tidak tersedia</p>
                  <p className="text-[12px] leading-relaxed text-muted">{cameraError}</p>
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
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/85 px-8 text-center text-paper">
                  <p className="font-display text-[14px] font-bold">Izinkan akses kamera</p>
                  <p className="text-[12px] leading-relaxed text-paper/70">
                    Pilih “Izinkan” pada dialog browser untuk mulai.
                  </p>
                </div>
              )}

              {countdown !== null && countdown > 0 && (
                <div className="absolute inset-0 grid place-items-center bg-ink/35">
                  <span className="font-display text-[88px] font-bold leading-none text-paper">{countdown}</span>
                </div>
              )}

              {countdown === 0 && <div className="absolute inset-0 bg-white" />}

              {isShooting && (
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                  {Array.from({ length: frames }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 w-5 ${i < photos.length ? 'bg-paper' : 'bg-paper/30'}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-3 flex gap-1.5">
              {Array.from({ length: frames }).map((_, i) => (
                <div
                  key={i}
                  className="relative aspect-[4/3] flex-1 overflow-hidden border border-line bg-white"
                >
                  {photos[i] ? (
                    <img src={photos[i]} alt={`Pose ${i + 1}`} className="h-full w-full object-cover" />
                  ) : (
                    <span className="grid h-full w-full place-items-center font-mono text-[10px] text-muted/50">
                      {i + 1}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Filter</p>
              <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
                {filterOptions.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFilterId(f.id)}
                    aria-pressed={filterId === f.id}
                    disabled={isShooting}
                    className={`shrink-0 border px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors disabled:opacity-50 ${
                      filterId === f.id
                        ? 'border-ink bg-ink text-paper'
                        : 'border-line text-muted hover:border-ink/50 hover:text-ink'
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={startShoot}
              disabled={!cameraReady || Boolean(cameraError) || isShooting}
              className="mt-7 w-full bg-accent px-6 py-3.5 text-[14px] font-semibold text-white shadow-[4px_4px_0_#2a251f] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#2a251f] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:hover:translate-x-0 disabled:hover:translate-y-0"
            >
              {isShooting ? `Pose ${Math.min(photos.length + 1, frames)} dari ${frames}` : `Mulai · ${frames} pose`}
            </button>

            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Hitung mundur 3 detik per pose
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
