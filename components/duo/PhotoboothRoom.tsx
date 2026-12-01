'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  db,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  collection,
  query,
  where,
  arrayUnion,
} from '@/lib/store';
import { FRAME_GAP, PADDING_BOTTOM, PADDING_TOP, PADDING_X, getFrameCount } from '@/lib/photoLayout';
import { PRESET_OVERLAYS } from '@/lib/templates';
import { filterOptions, getFilterCSS, swatchTextColor } from '@/lib/photoFilters';
import { compressScreenshot } from '@/lib/imageUtils';
import SupportCard from '@/components/SupportCard';
import Webcam from 'react-webcam';
import { FriendItem, RoomData, CustomOverlayData } from './types';
import { timestampToMillis, playNotificationSound, ROOM_TTL_MS } from './shared';
import {
  RefreshCcw,
  Check,
  Download,
  Send,
  X,
  Copy,
} from 'lucide-react';

function ChatIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4.4 3.6h15.2a1.8 1.8 0 0 1 1.8 1.8v8.4a1.8 1.8 0 0 1-1.8 1.8H9.9L5 19.8v-4.2H4.4a1.8 1.8 0 0 1-1.8-1.8V5.4a1.8 1.8 0 0 1 1.8-1.8Z"
        fill="currentColor"
      />
      <circle cx="8.2" cy="9.6" r="1" fill="#0A0A0A" />
      <circle cx="12" cy="9.6" r="1" fill="#0A0A0A" />
      <circle cx="15.8" cy="9.6" r="1" fill="#0A0A0A" />
    </svg>
  );
}

export default function PhotoboothRoom({ 
  roomCode, 
  role, 
  userName, 
  userUid, 
  friends, 
  onAddFriend, 
  onLeave 
}: { 
  roomCode: string; 
  role: 'host' | 'guest'; 
  userName: string; 
  userUid: string; 
  friends: FriendItem[]; 
  onAddFriend: (friend: FriendItem) => void; 
  onLeave: () => void; 
}) {
  const [room, setRoom] = useState<RoomData | null>(null);
  const [customOverlays, setCustomOverlays] = useState<CustomOverlayData[]>([]);
  // Photos live outside the room document so realtime updates stay small.
  const [photos, setPhotos] = useState<{ host: string[]; guest: string[] }>({ host: [], guest: [] });
  const roomRef = useRef<RoomData | null>(null);
  const customOverlaysRef = useRef<CustomOverlayData[]>([]);
  const photosRef = useRef<{ host: string[]; guest: string[] }>({ host: [], guest: [] });
  const imageCacheRef = useRef<Map<string, Promise<HTMLImageElement | null>>>(new Map());
  
  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    customOverlaysRef.current = customOverlays;
  }, [customOverlays]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    if (!roomCode) return;
    const unsubs = (['host', 'guest'] as const).map((who) =>
      onSnapshot(doc(db, 'room_photos', `${roomCode}__${who}`), (snap) => {
        const urls = (snap.data().urls as string[] | undefined) || [];
        setPhotos((prev) => (prev[who] === urls ? prev : { ...prev, [who]: urls }));
      })
    );
    return () => unsubs.forEach((unsub) => unsub());
  }, [roomCode]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'overlays'), (snap) => {
      const data: CustomOverlayData[] = [];
      snap.forEach((d) => data.push({ id: d.id, ...d.data() } as CustomOverlayData));
      const savedIds = new Set(data.map((o) => o.id));
      PRESET_OVERLAYS.forEach((preset) => {
        if (!savedIds.has(preset.id)) data.push(preset);
      });
      setCustomOverlays(data);
    });
    return unsub;
  }, []);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [supportVisible, setSupportVisible] = useState(false);
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Chat
  const [chatInput, setChatInput] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [lastReadCount, setLastReadCount] = useState(0);
  const prevMsgCountRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingActiveRef = useRef(false);
  const [partnerAdded, setPartnerAdded] = useState(false);

  const allMessages = room?.messages || [];
  const unreadCount = isChatOpen ? 0 : Math.max(0, allMessages.length - lastReadCount);

  useEffect(() => {
    if (isChatOpen) {
      messagesEndRef.current?.scrollIntoView();
    }
  }, [room?.messages?.length, room?.host?.isTyping, room?.guest?.isTyping, isChatOpen]);

  useEffect(() => {
    const msgs = room?.messages || [];
    if (msgs.length > prevMsgCountRef.current) {
      const newMsgs = msgs.slice(prevMsgCountRef.current);
      const partnerMsgs = newMsgs.filter((m) => m.senderId !== userUid);

      if (!isChatOpen && partnerMsgs.length > 0) {
        playNotificationSound();
      }
      prevMsgCountRef.current = msgs.length;
    }
  }, [room?.messages, isChatOpen, userUid]);

  const handleOpenChat = () => {
    setIsChatOpen(true);
    setLastReadCount(room?.messages?.length || 0);
  };
  
  const handleChatInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChatInput(e.target.value);
    
    if (roomCode) {
      if (!typingActiveRef.current) {
        typingActiveRef.current = true;
        updateDoc(doc(db, 'rooms', roomCode), {
          [`${role}.isTyping`]: true
        });
      }
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      typingTimeoutRef.current = setTimeout(() => {
        typingActiveRef.current = false;
        updateDoc(doc(db, 'rooms', roomCode), {
          [`${role}.isTyping`]: false
        });
      }, 2000);
    }
  };
  
  const otherRole = role === 'host' ? 'guest' : 'host';

  const capturePhoto = useCallback(() => {
    const webcam = webcamRef.current;
    const currentRoom = roomRef.current;
    if (!webcam || !currentRoom) return;

    const currentPhotos = photosRef.current[role] || [];
    const poseIndex = currentRoom.poseIndex || 0;
    // The countdown can re-run while snapshots arrive; never store two
    // photos for the same pose.
    if (currentPhotos.length > poseIndex) return;

    const imageSrc = webcam.getScreenshot();
    if (!imageSrc) return;

    compressScreenshot(imageSrc).then((photo) => {
      const latestRoom = roomRef.current;
      if (!latestRoom) return;
      const latestPhotos = photosRef.current[role] || [];
      const latestPose = latestRoom.poseIndex || 0;
      if (latestPhotos.length > latestPose) return;

      const newPhotos = [...latestPhotos, photo];
      const requiredPoses = getFrameCount(latestRoom.layout);

      setDoc(doc(db, 'room_photos', `${roomCode}__${role}`), { urls: newPhotos }).catch((err) => console.error('Gagal menyimpan foto:', err));
      updateDoc(doc(db, 'rooms', roomCode), {
        [`${role}.photoReady`]: newPhotos.length >= requiredPoses
      }).catch((err) => console.error('Gagal menyimpan foto:', err));
    });
  }, [roomCode, role]);

  const compositePhotos = useCallback(() => {
    const currentRoom = roomRef.current;
    const currentPhotos = photosRef.current;
    if (!canvasRef.current || !currentRoom) return;
    if (!currentPhotos.host.length || !currentPhotos.guest.length) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    canvas.width = 750; 
    canvas.height = 1050; 
    
    const loadImages = (urls: string[]) => {
       return Promise.all(urls.map(url => {
           if (!url) return Promise.resolve<HTMLImageElement | null>(null);
           const cache = imageCacheRef.current;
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
       }));
    };

    const bgTheme = currentRoom.overlayBackground || '#ffffff';
    let themeAssetsUrl: string[] = [];
    const customMatch = customOverlaysRef.current.find(o => o.hex === bgTheme);

    if (customMatch && customMatch.icon) {
      themeAssetsUrl = [customMatch.icon];
    }

    const customLayers = (customMatch && customMatch.layers && Array.isArray(customMatch.layers)) ? customMatch.layers : [];
    const layerUrls = customLayers.map((l) => l.src || '');

    Promise.all([
        loadImages(currentPhotos.host),
        loadImages(currentPhotos.guest),
        loadImages(themeAssetsUrl),
        loadImages(layerUrls)
    ]).then(([hostImgs, guestImgs, themeImgs, layerImgs]) => {
         const baseColor = customMatch?.baseColor || bgTheme;
         const gradient = customMatch?.gradient;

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
         
         const drawCover = (img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
             if (!img.naturalWidth || !img.naturalHeight) return;
             const imgRatio = img.width / img.height;
             const targetRatio = w / h;
             let sx, sy, sw, sh;
             if (imgRatio > targetRatio) {
                 sh = img.height;
                 sw = sh * targetRatio;
                 sx = (img.width - sw) / 2;
                 sy = 0;
             } else {
                 sw = img.width;
                 sh = sw / targetRatio;
                 sx = 0;
                 sy = (img.height - sh) / 2;
             }
             
             ctx.save();
             ctx.translate(x, y);
             ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
             ctx.restore();
         };

         const framesCount = getFrameCount(currentRoom.layout);
         const hostFilter = currentRoom.host.filter || 'normal';
         const guestFilter = currentRoom.guest.filter || 'normal';
         
         const gap = FRAME_GAP;
         const totalGaps = gap * (framesCount - 1);
         const paddingX = PADDING_X;
         const paddingTop = PADDING_TOP;
         const paddingBottom = PADDING_BOTTOM;
         
         const availableHeight = canvas.height - paddingTop - paddingBottom - totalGaps;
         const rowHeight = availableHeight / framesCount;
         const photoWidth = (canvas.width - (paddingX * 2)) / 2;
         
         for (let i = 0; i < framesCount; i++) {
             const y = paddingTop + i * (rowHeight + gap);
             
             const hostImg = hostImgs[i];
             const guestImg = guestImgs[i];

             ctx.filter = getFilterCSS(hostFilter);
             if (hostImg) drawCover(hostImg, paddingX,  y, photoWidth, rowHeight);
             
             ctx.filter = getFilterCSS(guestFilter);
             if (guestImg) drawCover(guestImg, paddingX + photoWidth, y, photoWidth, rowHeight);
         }

         ctx.filter = 'none';
         const baseColorLower = String(baseColor).toLowerCase();
         const textColor = baseColorLower === '#000000' ? '#ffffff' : '#18181b';
         const subColor = baseColorLower === '#000000' ? '#a1a1aa' : '#71717a';
         
         ctx.fillStyle = textColor;
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         
         const dateStr = (() => {
             const custom = currentRoom.footerDate;
             if (custom && /^\d{4}-\d{2}-\d{2}$/.test(custom)) {
                 const [y, m, d] = custom.split('-');
                 return `${d}.${m}.${y}`;
             }
             return new Date().toLocaleDateString('id-ID', {
                 day: '2-digit',
                 month: '2-digit',
                 year: 'numeric'
             }).replace(/\//g, '.');
         })();
         const showDate = currentRoom.showFooterDate !== false;
         const footerTitle = ((currentRoom.footerName || '').trim() || customMatch?.name || 'FOTOYOOK').toUpperCase();

         if (customMatch && themeImgs[0]) {
             const iconWidth = 70;
             const iconHeight = themeImgs[0].height * (iconWidth / themeImgs[0].width);
             ctx.drawImage(themeImgs[0], canvas.width / 2 - iconWidth / 2, canvas.height - 100, iconWidth, iconHeight);
         }

         ctx.fillStyle = textColor;
         ctx.font = customMatch
             ? 'bold 20px -apple-system, BlinkMacSystemFont, sans-serif'
             : 'bold 22px -apple-system, BlinkMacSystemFont, sans-serif';
         ctx.fillText(footerTitle, canvas.width / 2, canvas.height - (customMatch ? 45 : 50));

         ctx.fillStyle = subColor;
         ctx.font = '500 12px monospace';
         ctx.fillText(showDate ? `${dateStr} • ${roomCode.toUpperCase()}` : roomCode.toUpperCase(), canvas.width / 2, canvas.height - (customMatch ? 20 : 25));

         // Draw custom designed layers on top
         customLayers.forEach((layer, idx) => {
             if (layer.hidden) return;
             ctx.save();
             if (layer.opacity !== undefined && layer.opacity !== null) {
                 ctx.globalAlpha = Number(layer.opacity);
             }
             ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
             ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);

             if (layer.type === 'text' && layer.text) {
                 ctx.fillStyle = layer.color || '#18181B';
                 const fontSize = layer.fontSize || 32;
                 const fontFamily = layer.fontFamily || 'sans-serif';
                 ctx.font = `bold ${fontSize}px ${fontFamily}`;
                 ctx.textAlign = 'center';
                 ctx.textBaseline = 'middle';
                 ctx.fillText(layer.text, 0, 0);
             } else {
                 const img = layerImgs[idx];
                 if (img && img.complete && img.naturalWidth > 0) {
                     ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
                 }
             }
             ctx.restore();
         });
    });
  }, [roomCode]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      const ref = doc(db, 'rooms', roomCode);
      updateDoc(ref, {
        [`${role}.connected`]: false,
        [`${role}.ready`]: false,
      });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      handleBeforeUnload();
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [roomCode, role]);

  // Real-time Room Listener
  useEffect(() => {
    const ref = doc(db, 'rooms', roomCode);
    const unsub = onSnapshot(ref, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as RoomData;
        setRoom(data);
        
        if (role === 'host' && (data.status === 'both_connected' || data.status === 'ready')) {
          if (data.host.ready && data.guest.ready) {
            updateDoc(ref, {
              status: 'countdown',
              countdownStartAt: Date.now() + 3500,
              poseIndex: 0
            });
          }
        }
      } else {
        alert("Sesi telah berakhir.");
        onLeave();
      }
    });
    return unsub;
  }, [roomCode, role, onLeave]);

  // Expiry check
  useEffect(() => {
    if (!room?.createdAt || typeof room.createdAt.toDate !== 'function') return;
    
    const createdAtTime = room.createdAt.toDate().getTime();
    const expiryTime = createdAtTime + ROOM_TTL_MS;
    
    const checkExpiry = () => {
      if (Date.now() >= expiryTime) {
        alert("Sesi berakhir karena melewati batas waktu.");
        onLeave();
      }
    };
    
    checkExpiry();
    const interval = setInterval(checkExpiry, 10000);
    return () => clearInterval(interval);
  }, [room?.createdAt, onLeave]);

  // Countdown timer
  useEffect(() => {
    if (room?.status === 'countdown' && room.countdownStartAt) {
      const interval = setInterval(() => {
        const remaining = room.countdownStartAt! - Date.now();
        if (remaining <= 0) {
          clearInterval(interval);
          setCountdown(0);
          capturePhoto();
          
          if (role === 'host') {
             const requiredPoses = getFrameCount(room.layout);
             const currentPose = (room.poseIndex || 0) + 1;
             if (currentPose < requiredPoses) {
                 updateDoc(doc(db, 'rooms', roomCode), {
                     poseIndex: currentPose,
                     countdownStartAt: Date.now() + 3500,
                 });
             } else {
                 setTimeout(() => {
                     updateDoc(doc(db, 'rooms', roomCode), {
                         status: 'captured'
                     });
                 }, 500);
             }
          }
        } else {
          setCountdown(Math.ceil(remaining / 1000));
        }
      }, 100);
      return () => clearInterval(interval);
    } else {
      setTimeout(() => setCountdown(null), 0);
    }
  }, [room?.status, room?.countdownStartAt, room?.poseIndex, room?.layout, role, roomCode, capturePhoto]);

  useEffect(() => {
    if (room?.status === 'captured') {
        const timer = setTimeout(() => {
            compositePhotos();
        }, 300);
        return () => clearTimeout(timer);
    }
  }, [room?.status, photos.host, photos.guest, room?.host?.filter, room?.guest?.filter, room?.overlayBackground, room?.footerName, room?.footerDate, room?.showFooterDate, compositePhotos]);

  const toggleReady = () => {
    if (!room) return;
    const currentReady = room[role]?.ready;
    updateDoc(doc(db, 'rooms', roomCode), {
      [`${role}.ready`]: !currentReady
    });
  };

  const changeFilter = (filterId: string) => {
    setRoom((prev) => (prev ? { ...prev, [role]: { ...prev[role], filter: filterId } } : prev));
    updateDoc(doc(db, 'rooms', roomCode), {
      [`${role}.filter`]: filterId
    });
  };

  const changeOverlayBackground = (color: string) => {
    if (role === 'host') {
      setRoom((prev) => (prev ? { ...prev, overlayBackground: color } : prev));
      updateDoc(doc(db, 'rooms', roomCode), { overlayBackground: color });
    }
  };

  const updateFooter = (patch: { footerName?: string; footerDate?: string; showFooterDate?: boolean }) => {
    setRoom((prev) => (prev ? { ...prev, ...patch } : prev));
    updateDoc(doc(db, 'rooms', roomCode), patch);
  };

  const resetSession = () => {
    imageCacheRef.current.clear();
    setDoc(doc(db, 'room_photos', `${roomCode}__host`), { urls: [] });
    setDoc(doc(db, 'room_photos', `${roomCode}__guest`), { urls: [] });
    updateDoc(doc(db, 'rooms', roomCode), {
        status: 'both_connected',
        'host.ready': false,
        'guest.ready': false,
        'host.photoReady': false,
        'guest.photoReady': false,
        poseIndex: 0,
        countdownStartAt: null
    });
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !roomCode) return;
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingActiveRef.current = false;
    
    const newMessage = {
      text: chatInput.trim(),
      senderId: userUid,
      senderName: userName,
      role: role,
      timestamp: Date.now()
    };
    
    updateDoc(doc(db, 'rooms', roomCode), {
      messages: arrayUnion(newMessage),
      [`${role}.isTyping`]: false
    });
    setChatInput('');
  };

  const handleSavePartnerAsFriend = () => {
    const partnerData = room?.[otherRole];
    if (partnerData?.uid) {
      onAddFriend({
        uid: partnerData.uid,
        name: partnerData.name || (otherRole === 'host' ? 'Host' : 'Guest')
      });
      setPartnerAdded(true);
      setTimeout(() => setPartnerAdded(false), 2000);
    }
  };

  const downloadPhoto = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `fotoyuk-${roomCode}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
    setSupportVisible(true);
  };

  if (!room) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-[12px] text-[#6F6F6F]">
        Menghubungkan ke room...
      </div>
    );
  }

  const isCaptured = room.status === 'captured';
  const myData = room[role];
  const otherData = room[otherRole];
  const partnerName = otherData?.name || (otherRole === 'host' ? 'Host' : 'Guest');
  const isPartnerAlreadyFriend = otherData?.uid && friends.some(f => f.uid === otherData.uid);
  const poseTotal = getFrameCount(room.layout);

  let statusText = 'Menunggu peserta terhubung';
  if (cameraError) {
    statusText = 'Kamera tidak tersedia';
  } else if (!cameraReady) {
    statusText = 'Menyiapkan kamera';
  } else if (room.status === 'both_connected' || room.status === 'ready') {
    if (!otherData?.connected) {
      statusText = `${partnerName} terputus`;
    } else if (myData?.ready && !otherData?.ready) {
      statusText = `Menunggu ${partnerName}`;
    } else if (!myData?.ready && otherData?.ready) {
      statusText = `${partnerName} sudah siap`;
    } else {
      statusText = 'Keduanya siap';
    }
  }

  return (
    <div className="app-enter flex min-h-screen flex-col bg-white text-[#0A0A0A]">
      <header className="border-b border-[#E4E4E4]">
        <div className="mx-auto flex h-14 w-full max-w-[430px] items-center justify-between gap-3 px-5">
          <button
            onClick={() => navigator.clipboard.writeText(roomCode)}
            className="flex items-center gap-2 rounded border border-[#0A0A0A] px-2.5 py-1.5 text-[13px] font-semibold tracking-[0.16em] transition-colors hover:bg-[#0A0A0A] hover:text-white"
            title="Salin kode room"
          >
            {roomCode}
            <Copy className="h-3 w-3 opacity-60" />
          </button>

          <div className="flex shrink-0 items-center gap-2">
            {otherData?.connected && otherData?.uid && !isPartnerAlreadyFriend && (
              <button
                onClick={handleSavePartnerAsFriend}
                className="rounded border border-[#E4E4E4] px-2.5 py-1.5 text-[11px] font-semibold text-[#6F6F6F] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
                title="Tambah sebagai teman"
              >
                {partnerAdded ? 'Berteman' : 'Tambah teman'}
              </button>
            )}
            <button
              onClick={onLeave}
              className="px-1 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6F6F6F] transition-colors hover:text-[#0A0A0A]"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[430px] flex-1 px-5 pb-24 pt-6">
        {isCaptured ? (
          <div key="result" className="app-fade">
            <div className="rounded border border-[#E4E4E4] bg-white p-3">
              <canvas ref={canvasRef} className="block w-full" style={{ aspectRatio: '5 / 7' }} />
            </div>

            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Filter kamu</p>
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {filterOptions.map(f => {
                const active = (myData?.filter || 'normal') === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => changeFilter(f.id)}
                    aria-pressed={active}
                    className={`h-10 shrink-0 rounded border px-3 text-[11px] font-semibold transition-colors ${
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

            {role === 'host' && (
              <>
                <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Warna kertas</p>
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {[
                    { id: 'white', hex: '#ffffff', icon: undefined, label: undefined, baseColor: '#ffffff' },
                    { id: 'light', hex: '#f4f4f4', icon: undefined, label: undefined, baseColor: '#f4f4f4' },
                    { id: 'gray', hex: '#6f6f6f', icon: undefined, label: undefined, baseColor: '#6f6f6f' },
                    { id: 'black', hex: '#0a0a0a', icon: undefined, label: undefined, baseColor: '#0a0a0a' },
                    ...customOverlays
                      .filter(o => !o.layout || o.layout === room.layout)
                      .map(o => ({
                        id: o.id,
                        hex: o.hex,
                        icon: o.icon,
                        label: o.label || o.name?.slice(0, 4),
                        baseColor: o.baseColor
                      }))
                  ].map((bg) => {
                    const active = (room.overlayBackground || '#ffffff') === bg.hex;
                    return (
                      <button
                        key={bg.id}
                        onClick={() => changeOverlayBackground(bg.hex)}
                        aria-pressed={active}
                        title={bg.label || bg.hex}
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded border transition-colors ${
                          active ? 'border-[#0A0A0A] ring-1 ring-[#0A0A0A]' : 'border-[#E4E4E4] hover:border-[#0A0A0A]'
                        }`}
                        style={{ backgroundColor: bg.hex.startsWith('#') ? bg.hex : (bg.baseColor || '#ffffff') }}
                      >
                        {bg.icon ? (
                          <img src={bg.icon} alt="" className="h-4 w-4 object-contain" />
                        ) : bg.label ? (
                          <span
                            className="text-[7.5px] font-bold uppercase leading-none tracking-wide"
                            style={{ color: swatchTextColor(bg.baseColor || bg.hex) }}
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
                      checked={room.showFooterDate !== false}
                      onChange={(e) => updateFooter({ showFooterDate: e.target.checked })}
                      className="h-3 w-3 accent-[#0A0A0A]"
                    />
                    Tanggal
                  </label>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    defaultValue={room.footerName || ''}
                    placeholder="Nama"
                    maxLength={28}
                    aria-label="Nama pada foto"
                    onBlur={(e) => updateFooter({ footerName: e.target.value.trim() })}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                    className="h-10 rounded border border-[#E4E4E4] px-3 text-[12.5px] placeholder:text-[#A0A0A0] focus:border-[#0A0A0A] focus:outline-none"
                  />
                  <input
                    type="date"
                    value={room.footerDate || ''}
                    disabled={room.showFooterDate === false}
                    aria-label="Tanggal pada foto"
                    onChange={(e) => updateFooter({ footerDate: e.target.value })}
                    className="h-10 rounded border border-[#E4E4E4] px-3 text-[12.5px] focus:border-[#0A0A0A] focus:outline-none disabled:opacity-40"
                  />
                </div>
              </>
            )}

            <div className="mt-6 flex gap-2">
              <button
                onClick={downloadPhoto}
                className="flex h-12 flex-[2] items-center justify-center gap-2 rounded bg-[#0A0A0A] text-[14px] font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#1A1A1A] active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Simpan
              </button>
              <button
                onClick={resetSession}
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
          </div>
        ) : (
          <div>
            <div
              className="relative overflow-hidden rounded bg-[#0A0A0A]"
              style={{
                aspectRatio: room.layout === '4-frames' ? '276 / 156' : room.layout === '3-frames' ? '276 / 216' : '276 / 336'
              }}
            >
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
                  screenshotQuality={0.8}
                  videoConstraints={{ facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }}
                  onUserMedia={() => setCameraReady(true)}
                  onUserMediaError={(err) => { setCameraReady(false); setCameraError(typeof err === 'string' ? err : err.message || 'Error kamera'); }}
                  className="h-full w-full object-cover"
                  style={{ filter: getFilterCSS(myData?.filter || 'normal') }}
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
                  <span className="text-[96px] font-semibold leading-none text-white">{countdown}</span>
                </div>
              )}

              {countdown === 0 && <div className="absolute inset-0 bg-white" />}

              {countdown !== null && (
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                  {Array.from({ length: poseTotal }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-[3px] w-6 ${i <= (room.poseIndex || 0) ? 'bg-white' : 'bg-white/25'}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { key: 'host', label: room.host?.name || 'Host', data: room.host },
                { key: 'guest', label: room.guest?.name || 'Menunggu', data: room.guest },
              ].map((p) => (
                <div
                  key={p.key}
                  className={`flex items-center gap-2 rounded border px-3 py-2.5 ${
                    p.key === role ? 'border-[#0A0A0A]' : 'border-[#E4E4E4]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      !p.data?.connected ? 'bg-[#C4C4C4]' : p.data?.ready ? 'bg-[#0A0A0A]' : 'bg-[#6F6F6F]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate text-[11px] font-semibold">{p.label}</span>
                </div>
              ))}
            </div>

            {countdown === null && (
              <div className="mt-6">
                {!cameraError && (
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6F6F6F]">{statusText}</p>
                )}
                <button
                  onClick={toggleReady}
                  disabled={!otherData?.connected || Boolean(cameraError) || !cameraReady}
                  className={`mt-3 h-14 w-full rounded text-[15px] font-semibold transition-[transform,background-color] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
                    myData?.ready
                      ? 'border border-[#0A0A0A] bg-white text-[#0A0A0A] hover:bg-[#F4F4F4]'
                      : 'bg-[#0A0A0A] text-white hover:bg-[#1A1A1A]'
                  }`}
                >
                  {myData?.ready ? 'Siap' : 'Saya siap foto'}
                </button>
                <p className="mt-3 text-center text-[11px] text-[#6F6F6F]">
                  Bagikan kode {roomCode} ke pasangan
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      <div className="fixed bottom-4 right-4 z-40">
        {isChatOpen ? (
          <div className="app-sheet flex h-80 w-72 flex-col rounded border border-[#0A0A0A] bg-white">
            <div className="flex items-center justify-between border-b border-[#E4E4E4] px-3 py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6F6F6F]">Obrolan</span>
              <button
                onClick={() => setIsChatOpen(false)}
                className="text-[#6F6F6F] transition-colors hover:text-[#0A0A0A]"
                aria-label="Tutup obrolan"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
              {(!room.messages || room.messages.length === 0) && (
                <p className="py-8 text-center text-[11px] text-[#A0A0A0]">Belum ada pesan</p>
              )}

              {room.messages?.map((msg, i) => {
                const isMe = msg.senderId === userUid;
                return (
                  <div key={i} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] rounded px-2.5 py-1.5 text-[12px] leading-snug ${
                      isMe ? 'bg-[#0A0A0A] text-white' : 'border border-[#E4E4E4] bg-white text-[#0A0A0A]'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMessage} className="flex gap-1.5 border-t border-[#E4E4E4] p-2">
              <input
                type="text"
                value={chatInput}
                onChange={handleChatInputChange}
                placeholder="Ketik pesan"
                className="h-9 flex-1 rounded border border-[#E4E4E4] px-2.5 text-[12px] placeholder:text-[#A0A0A0] focus:border-[#0A0A0A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                className="grid h-9 w-9 place-items-center rounded bg-[#0A0A0A] text-white transition-colors hover:bg-[#1A1A1A] disabled:opacity-40"
                aria-label="Kirim pesan"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        ) : (
          <button
            onClick={handleOpenChat}
            className="relative grid h-12 w-12 place-items-center rounded bg-[#0A0A0A] text-white transition-colors hover:bg-[#1A1A1A]"
            title="Obrolan"
            aria-label="Buka obrolan"
          >
            <ChatIcon className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[9px] font-bold text-[#0A0A0A]">
                {unreadCount}
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
