'use client';

import { useEffect, useRef, useState } from 'react';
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
} from '@/lib/store';
import { generateRoomCode } from '@/lib/utils';
import SoloStudio from '@/components/SoloStudio';
import PhotoboothRoom from './PhotoboothRoom';
import { FriendItem, IncomingInvite } from './types';
import { getLocalName, timestampToMillis, playNotificationSound, ROOM_TTL_MS } from './shared';
import { Check, Copy, Pencil, Trash2, X } from 'lucide-react';
import { PAPER_LIST, type PaperId } from '@/lib/paper';
import { getTemplate } from '@/lib/template';

const INK = '#0A0A0A';
const GRAY = '#6F6F6F';
const LINE = '#E4E4E4';
const SOFT = '#F4F4F4';

export default function MainApp({ user }: { user: { uid: string } }) {
  const [roomCode, setRoomCode] = useState('');
  const [role, setRole] = useState<'host' | 'guest' | null>(null);
  const [joinInput, setJoinInput] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectedLayout, setSelectedLayout] = useState<'2-frames' | '3-frames' | '4-frames'>('2-frames');
  const [soloPaperId, setSoloPaperId] = useState<PaperId>('strip2r');
  const [boothMode, setBoothMode] = useState<'solo' | 'duo'>('solo');
  const [soloActive, setSoloActive] = useState(false);
  const [view, setView] = useState<'home' | 'friends'>('home');
  const [joinOpen, setJoinOpen] = useState(false);
  const [navDir, setNavDir] = useState<'forward' | 'back' | null>(null);

  const switchMode = (next: 'solo' | 'duo') => {
    setBoothMode(next);
    if (next === 'solo' && selectedLayout === '3-frames') {
      setSelectedLayout('2-frames');
    }
  };

  const [userName, setUserName] = useState<string>(() => getLocalName());
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState<string>(() => getLocalName());
  const [friends, setFriends] = useState<FriendItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem(`pb_friends_${user.uid}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [friendsData, setFriendsData] = useState<Record<string, FriendItem>>({});
  const lastFriendsJsonRef = useRef<string>('');
  const lastInviteSoundRef = useRef<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pasteLinkInput, setPasteLinkInput] = useState('');
  const [linkAddError, setLinkAddError] = useState('');
  const [linkAddSuccess, setLinkAddSuccess] = useState('');
  const [incomingInvite, setIncomingInvite] = useState<IncomingInvite | null>(null);
  const [pendingFriendModal, setPendingFriendModal] = useState<{ uid: string; name: string } | null>(null);
  const [sendingInviteTo, setSendingInviteTo] = useState<string | null>(null);
  const [nowTime, setNowTime] = useState<number>(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setNowTime(Date.now());
    }, 0);
    const interval = setInterval(() => {
      setNowTime(Date.now());
    }, 8000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const name = getLocalName();
    const userDocRef = doc(db, 'users', user.uid);
    setDoc(userDocRef, {
      uid: user.uid,
      name: name,
      lastSeen: Date.now(),
      status: 'online',
      currentRoomCode: null
    }, { merge: true });

    const heartbeat = setInterval(() => {
      updateDoc(userDocRef, {
        lastSeen: Date.now(),
        status: 'online'
      }).catch(() => {});
    }, 15000);

    return () => clearInterval(heartbeat);
  }, [user.uid]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const addParam = params.get('add');
      const uidParam = params.get('u');

      if (addParam && uidParam && uidParam !== user.uid) {
        let cleanName = decodeURIComponent(addParam).trim();
        if (!cleanName.startsWith('@')) cleanName = '@' + cleanName;

        setTimeout(() => {
          setPendingFriendModal({
            uid: uidParam,
            name: cleanName
          });
        }, 100);
      }
    } catch {
      // Ignored
    }
  }, [user.uid]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mode = new URLSearchParams(window.location.search).get('mode');
    setTimeout(() => {
      if (mode === 'solo') {
        setBoothMode('solo');
        setSelectedLayout('2-frames');
        setSoloActive(true);
      } else if (mode === 'duo') {
        setBoothMode('duo');
        setView('home');
      }
    }, 0);
  }, []);

  useEffect(() => {
    const userDocRef = doc(db, 'users', user.uid);
    const unsub = onSnapshot(userDocRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.friends && Array.isArray(data.friends)) {
          const nextJson = JSON.stringify(data.friends);
          if (nextJson !== lastFriendsJsonRef.current) {
            lastFriendsJsonRef.current = nextJson;
            setFriends(data.friends);
            localStorage.setItem(`pb_friends_${user.uid}`, nextJson);
          }
        }
      }
    });
    return unsub;
  }, [user.uid]);

  useEffect(() => {
    if (friends.length === 0) return;
    const unsubs: (() => void)[] = [];

    friends.forEach((friend) => {
      const fRef = doc(db, 'users', friend.uid);
      const unsub = onSnapshot(fRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data() as FriendItem;
          setFriendsData((prev) => ({
            ...prev,
            [friend.uid]: {
              ...friend,
              name: data.name || friend.name,
              status: data.status || 'offline',
              lastSeen: data.lastSeen,
              currentRoomCode: data.currentRoomCode || null
            }
          }));
        }
      });
      unsubs.push(unsub);
    });

    return () => {
      unsubs.forEach(u => u());
    };
  }, [friends]);

  useEffect(() => {
    if (roomCode) return;

    const q = query(
      collection(db, 'invites'),
      where('toUid', '==', user.uid),
      where('status', '==', 'pending')
    );

    const unsub = onSnapshot(q, (snap) => {
      const now = Date.now();
      const pending: IncomingInvite[] = [];
      snap.forEach((d) => {
        const invite = { id: d.id, ...d.data() } as IncomingInvite;
        const createdAt = timestampToMillis(invite.createdAt);
        if (createdAt && now - createdAt > ROOM_TTL_MS) return;
        pending.push(invite);
      });

      if (pending.length > 0) {
        pending.sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
        const latest = pending[0];
        setIncomingInvite(latest);
        if (latest.id !== lastInviteSoundRef.current) {
          lastInviteSoundRef.current = latest.id;
          playNotificationSound();
        }
      } else {
        setIncomingInvite(null);
      }
    });

    return unsub;
  }, [user.uid, roomCode]);

  const saveUserName = async () => {
    if (!tempName.trim()) return;
    let newName = tempName.trim();
    if (!newName.startsWith('@')) {
      newName = '@' + newName.replace(/^@+/, '');
    }
    setUserName(newName);
    localStorage.setItem('pb_name', newName);
    setIsEditingName(false);

    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: newName
      });
    } catch (e) {
      console.error(e);
    }
  };

  const getMyFriendLink = () => {
    if (typeof window === 'undefined') return '';
    const cleanNick = userName.startsWith('@') ? userName.substring(1) : userName;
    return `${window.location.origin}/studio?add=${encodeURIComponent(cleanNick)}&u=${user.uid}`;
  };

  const copyMyFriendLink = () => {
    const link = getMyFriendLink();
    if (!link) return;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const confirmAddFriendFromModal = async () => {
    if (!pendingFriendModal) return;
    const target = pendingFriendModal;

    if (target.uid === user.uid) {
      alert('Ini link profil kamu sendiri.');
      setPendingFriendModal(null);
      return;
    }

    if (friends.some(f => f.uid === target.uid)) {
      alert(`${target.name} sudah ada di daftar teman.`);
      setPendingFriendModal(null);
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      return;
    }

    const newFriendList: FriendItem[] = [
      ...friends,
      {
        uid: target.uid,
        name: target.name
      }
    ];

    setFriends(newFriendList);
    localStorage.setItem(`pb_friends_${user.uid}`, JSON.stringify(newFriendList));
    await updateDoc(doc(db, 'users', user.uid), {
      friends: newFriendList
    }).catch(() => {});

    setPendingFriendModal(null);
    setView('friends');
    setLinkAddSuccess(`Berhasil menambahkan ${target.name}!`);

    if (typeof window !== 'undefined') {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  };

  const handlePasteFriendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkAddError('');
    setLinkAddSuccess('');

    const input = pasteLinkInput.trim();
    if (!input) return;

    try {
      let url: URL;
      try {
        url = new URL(input);
      } catch {
        setLinkAddError('Format link tidak valid.');
        return;
      }

      const addParam = url.searchParams.get('add');
      const uidParam = url.searchParams.get('u');

      if (!uidParam) {
        setLinkAddError('Link tidak valid.');
        return;
      }

      if (uidParam === user.uid) {
        setLinkAddError('Ini link profil kamu sendiri.');
        return;
      }

      if (friends.some(f => f.uid === uidParam)) {
        setLinkAddError('Sudah ada di daftar teman.');
        return;
      }

      const targetSnap = await getDoc(doc(db, 'users', uidParam));
      let targetName = addParam ? (addParam.startsWith('@') ? addParam : `@${addParam}`) : '@Teman';

      if (targetSnap.exists()) {
        const tData = targetSnap.data();
        if (tData.name) targetName = tData.name;
      }

      const newFriendList: FriendItem[] = [
        ...friends,
        {
          uid: uidParam,
          name: targetName
        }
      ];

      setFriends(newFriendList);
      localStorage.setItem(`pb_friends_${user.uid}`, JSON.stringify(newFriendList));
      await updateDoc(doc(db, 'users', user.uid), {
        friends: newFriendList
      });

      setLinkAddSuccess(`Berhasil menambahkan ${targetName}!`);
      setPasteLinkInput('');
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Coba lagi';
      setLinkAddError('Gagal: ' + errorMsg);
    }
  };

  const removeFriend = async (friendUid: string) => {
    const updated = friends.filter(f => f.uid !== friendUid);
    setFriends(updated);
    localStorage.setItem(`pb_friends_${user.uid}`, JSON.stringify(updated));
    await updateDoc(doc(db, 'users', user.uid), {
      friends: updated
    }).catch(() => {});
  };

  const createRoom = async () => {
    setCreating(true);
    setError('');
    try {
      let code = '';
      let success = false;

      for (let i = 0; i < 5; i++) {
        code = generateRoomCode();
        const ref = doc(db, 'rooms', code);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            createdAt: serverTimestamp(),
            status: 'waiting',
            layout: selectedLayout,
            overlayBackground: '#ffffff',
            messages: [],
            countdownStartAt: null,
            hostUid: user.uid,
            guestUid: null,
            host: {
              uid: user.uid,
              name: userName,
              connected: true,
              ready: false,
              photoUrl: null,
              photoReady: false
            },
            guest: {
              uid: null,
              name: null,
              connected: false,
              ready: false,
              photoUrl: null,
              photoReady: false
            }
          });

          updateDoc(doc(db, 'users', user.uid), {
            status: 'in_booth',
            currentRoomCode: code
          }).catch(() => {});

          success = true;
          break;
        }
      }

      if (success) {
        setRole('host');
        setRoomCode(code);
      } else {
        setError('Gagal membuat room. Silakan coba lagi.');
      }
    } catch (err) {
      console.error(err);
      setError('Gagal membuat room. Periksa koneksi lalu coba lagi.');
    } finally {
      setCreating(false);
    }
  };

  const inviteFriendToPhotobooth = async (friend: FriendItem) => {
    setSendingInviteTo(friend.uid);
    try {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code = generateRoomCode();
        const ref = doc(db, 'rooms', code);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            createdAt: serverTimestamp(),
            status: 'waiting',
            layout: selectedLayout,
            overlayBackground: '#ffffff',
            messages: [],
            countdownStartAt: null,
            hostUid: user.uid,
            guestUid: friend.uid,
            host: {
              uid: user.uid,
              name: userName,
              connected: true,
              ready: false,
              photoUrl: null,
              photoReady: false
            },
            guest: {
              uid: friend.uid,
              name: friend.name,
              connected: false,
              ready: false,
              photoUrl: null,
              photoReady: false
            }
          });

          const inviteDocRef = doc(collection(db, 'invites'));
          await setDoc(inviteDocRef, {
            fromUid: user.uid,
            fromName: userName,
            toUid: friend.uid,
            roomCode: code,
            layout: selectedLayout,
            status: 'pending',
            createdAt: serverTimestamp()
          });

          updateDoc(doc(db, 'users', user.uid), {
            status: 'in_booth',
            currentRoomCode: code
          }).catch(() => {});

          setRole('host');
          setRoomCode(code);
          break;
        }
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Error';
      alert('Gagal mengirim ajakan: ' + errorMsg);
    } finally {
      setSendingInviteTo(null);
    }
  };

  const joinFriendRoom = async (friendRoomCode: string) => {
    if (!friendRoomCode) return;
    setError('');
    try {
      const ref = doc(db, 'rooms', friendRoomCode);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        setError('Room sudah tidak ada.');
        return;
      }
      const data = snap.data();
      if (data.status !== 'waiting') {
        setError('Room sedang berjalan.');
        return;
      }
      if (data.host?.uid === user.uid) {
        setError('Itu room kamu sendiri.');
        return;
      }
      if (data.host?.connected === false) {
        setError('Host sudah keluar dari room.');
        return;
      }
      if (data.guest?.uid && data.guest.uid !== user.uid) {
        setError('Room sudah diisi peserta lain.');
        return;
      }

      await updateDoc(ref, {
        'guest.uid': user.uid,
        'guest.name': userName,
        'guest.connected': true,
        guestUid: user.uid,
        status: 'both_connected'
      });

      updateDoc(doc(db, 'users', user.uid), {
        status: 'in_booth',
        currentRoomCode: friendRoomCode
      }).catch(() => {});

      setRole('guest');
      setRoomCode(friendRoomCode);
    } catch (err) {
      console.error(err);
      setError('Gagal masuk room. Periksa koneksi lalu coba lagi.');
    }
  };

  const acceptInvite = async () => {
    if (!incomingInvite) return;
    try {
      const roomRef = doc(db, 'rooms', incomingInvite.roomCode);
      const snap = await getDoc(roomRef);
      if (!snap.exists()) {
        alert('Sesi photobooth sudah berakhir.');
        setIncomingInvite(null);
        return;
      }

      const data = snap.data();
      const unavailable =
        data.status !== 'waiting' ||
        data.host?.uid === user.uid ||
        data.host?.connected === false ||
        (data.guest?.uid && data.guest.uid !== user.uid);

      if (unavailable) {
        await updateDoc(doc(db, 'invites', incomingInvite.id), { status: 'declined' }).catch(() => {});
        alert('Room ini sudah tidak tersedia.');
        setIncomingInvite(null);
        return;
      }

      await updateDoc(doc(db, 'invites', incomingInvite.id), { status: 'accepted' });

      await updateDoc(roomRef, {
        'guest.uid': user.uid,
        'guest.name': userName,
        'guest.connected': true,
        guestUid: user.uid,
        status: 'both_connected'
      });

      updateDoc(doc(db, 'users', user.uid), {
        status: 'in_booth',
        currentRoomCode: incomingInvite.roomCode
      }).catch(() => {});

      setRole('guest');
      setRoomCode(incomingInvite.roomCode);
      setIncomingInvite(null);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Error';
      alert('Gagal menerima undangan: ' + errorMsg);
    }
  };

  const declineInvite = async () => {
    if (!incomingInvite) return;
    try {
      await updateDoc(doc(db, 'invites', incomingInvite.id), { status: 'declined' });
      setIncomingInvite(null);
    } catch {
      setIncomingInvite(null);
    }
  };

  const joinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = joinInput.trim().toUpperCase();
    if (code.length < 4) return;

    try {
      const ref = doc(db, 'rooms', code);
      const snap = await getDoc(ref);

      if (!snap.exists()) {
        setError('Kode room tidak ditemukan.');
        return;
      }

      const data = snap.data();
      if (data.status !== 'waiting') {
        setError('Room sudah penuh atau sedang aktif.');
        return;
      }
      if (data.host?.uid === user.uid) {
        setError('Itu kode room kamu sendiri.');
        return;
      }
      if (data.host?.connected === false) {
        setError('Host sudah keluar dari room.');
        return;
      }
      if (data.guest?.uid && data.guest.uid !== user.uid) {
        setError('Room sudah diisi peserta lain.');
        return;
      }

      await updateDoc(ref, {
        'guest.uid': user.uid,
        'guest.name': userName,
        'guest.connected': true,
        guestUid: user.uid,
        status: 'both_connected'
      });

      updateDoc(doc(db, 'users', user.uid), {
        status: 'in_booth',
        currentRoomCode: code
      }).catch(() => {});

      setRole('guest');
      setRoomCode(code);
    } catch (err) {
      console.error(err);
      setError('Gagal bergabung. Periksa koneksi lalu coba lagi.');
    }
  };

  if (soloActive) {
    return (
      <SoloStudio
        paperId={soloPaperId}
        userName={userName}
        onExit={() => {
          setSoloActive(false);
          if (typeof window !== 'undefined' && window.location.search) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }}
      />
    );
  }

  if (roomCode && role) {
    return (
      <PhotoboothRoom
        roomCode={roomCode}
        role={role}
        userName={userName}
        userUid={user.uid}
        friends={friends}
        onAddFriend={(f) => {
          if (!friends.some(item => item.uid === f.uid)) {
            const updated = [...friends, f];
            setFriends(updated);
            localStorage.setItem(`pb_friends_${user.uid}`, JSON.stringify(updated));
            updateDoc(doc(db, 'users', user.uid), { friends: updated }).catch(() => {});
          }
        }}
        onLeave={() => {
          setRoomCode('');
          setRole(null);
          updateDoc(doc(db, 'users', user.uid), {
            status: 'online',
            currentRoomCode: null
          }).catch(() => {});
        }}
      />
    );
  }

  const friendRows = friends.map((friend) => {
    const dynamic = friendsData[friend.uid] || friend;
    const isOnline = Boolean(dynamic.lastSeen && nowTime && (nowTime - dynamic.lastSeen < 45000));
    const isInBooth = Boolean(dynamic.status === 'in_booth' && dynamic.currentRoomCode);
    return {
      friend,
      name: dynamic.name || friend.name,
      isOnline,
      isInBooth,
      roomCode: dynamic.currentRoomCode || null,
    };
  });

  const onlineCount = friendRows.filter((row) => row.isOnline || row.isInBooth).length;
  const takeValue = Number(selectedLayout.charAt(0));
  const soloTemplate = getTemplate(soloPaperId);
  const previewCols = boothMode === 'duo' ? 2 : soloTemplate.columns;
  const previewRows = boothMode === 'duo' ? takeValue : soloTemplate.rows;
  const PREVIEW_GAP = 6;
  const PREVIEW_HEIGHT = 128;
  const previewCellH = (PREVIEW_HEIGHT - PREVIEW_GAP * (previewRows - 1)) / previewRows;
  const previewRatio = boothMode === 'duo' ? 4 / 3 : soloTemplate.slotRatio;
  const previewCellW = previewCellH * previewRatio;
  const previewWidth = previewCols * previewCellW + PREVIEW_GAP * (previewCols - 1);
  const previewCount = previewCols * previewRows;
  const takeOptions = boothMode === 'solo' ? ['2-frames', '4-frames'] : ['2-frames', '3-frames', '4-frames'];
  const takeCount = (id: string) => Number(id.charAt(0));

  const segmented = (
    <div className="flex h-12 w-full items-center rounded bg-[#F4F4F4] p-0.5">
      {(['solo', 'duo'] as const).map((mode) => {
        const active = boothMode === mode;
        return (
          <button
            key={mode}
            type="button"
            onClick={() => switchMode(mode)}
            aria-pressed={active}
            className={`h-full flex-1 rounded text-[13px] font-semibold transition-colors ${
              active ? 'bg-[#0A0A0A] text-white' : 'text-[#6F6F6F]'
            }`}
          >
            {mode === 'solo' ? 'Solo' : 'Duo'}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-[#0A0A0A]">
      <header className="border-b border-[#E4E4E4]">
        <div className="mx-auto flex h-14 w-full max-w-[430px] items-center justify-between px-5">
          {view === 'friends' ? (
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => {
                  setNavDir('back');
                  setView('home');
                }}
                className="-ml-1 p-1 text-[#6F6F6F] transition-colors hover:text-[#0A0A0A]"
                aria-label="Kembali"
              >
                <span className="text-[18px] leading-none">←</span>
              </button>
              <span className="text-[15px] font-semibold">Friend list</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center bg-[#0A0A0A] text-[12px] font-bold leading-none text-white">
                F
              </span>
              <span className="text-[15px] font-semibold tracking-tight">Fotoyuk</span>
            </div>
          )}

          {isEditingName ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void saveUserName();
                  if (e.key === 'Escape') setIsEditingName(false);
                }}
                className="h-7 w-28 border-b border-[#0A0A0A] bg-transparent px-1 text-[12px] focus:outline-none"
                maxLength={20}
                autoFocus
                aria-label="Nama tampilan"
              />
              <button onClick={saveUserName} className="p-1 text-[#0A0A0A] hover:text-[#6F6F6F]" aria-label="Simpan nama">
                <Check className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => setIsEditingName(false)} className="p-1 text-[#6F6F6F]" aria-label="Batal ganti nama">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setTempName(userName);
                setIsEditingName(true);
              }}
              className="group -my-1.5 flex items-center gap-1.5 py-1.5 text-[11px] text-[#6F6F6F] transition-colors hover:text-[#0A0A0A]"
              title="Ganti nama"
            >
              <span>{userName}</span>
              <Pencil className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
          )}
        </div>
      </header>

      <main
        key={view}
        className={`mx-auto w-full max-w-[430px] px-5 pb-20 pt-7 ${
          navDir === 'forward' ? 'app-enter' : navDir === 'back' ? 'app-enter-back' : ''
        }`}
      >
        {view === 'home' ? (
          <div>
            <h1 className="text-[40px] font-semibold leading-none tracking-[-0.02em]">Mulai foto</h1>
            <p className="mt-4 text-[13px] text-[#6F6F6F]">Pilih mode, lalu mulai sesi.</p>

            <div className="relative mt-6 h-[200px] overflow-hidden rounded bg-[#0A0A0A]">
              <div className="flex h-full items-center justify-center" aria-hidden="true">
                <div
                  key={`${boothMode}-${boothMode === 'solo' ? soloPaperId : selectedLayout}`}
                  className="app-fade grid"
                  style={{
                    gridTemplateColumns: `repeat(${previewCols}, ${previewCellW}px)`,
                    gap: PREVIEW_GAP,
                    width: previewWidth,
                  }}
                >
                  {Array.from({ length: previewCount }).map((_, i) => (
                    <span
                      key={i}
                      className="block rounded-[2px]"
                      style={{
                        height: previewCellH,
                        background:
                          i % 2 === 0
                            ? 'linear-gradient(160deg,#EDEDED,#C9C9C9)'
                            : 'linear-gradient(160deg,#DCDCDC,#AEAEAE)',
                      }}
                    />
                  ))}
                </div>
              </div>
              <span className="absolute bottom-3 left-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8F8F8F]">
                Pratinjau · {boothMode === 'duo' ? `${takeValue} take` : soloTemplate.slots.length + ' foto'} ·{' '}
                {boothMode === 'duo' ? 'duo' : soloPaperId === 'strip2r' ? 'strip 2×6' : '4R'}
              </span>
            </div>

            <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Mode</p>
            <div className="mt-3">{segmented}</div>

            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">
              {boothMode === 'solo' ? 'Kertas' : 'Jumlah take'}
            </p>
            <div className="mt-3 flex gap-2">
              {boothMode === 'solo'
                ? PAPER_LIST.map((paper) => {
                    const active = soloPaperId === paper.id;
                    return (
                      <button
                        key={paper.id}
                        type="button"
                        onClick={() => setSoloPaperId(paper.id)}
                        aria-pressed={active}
                        className={`h-14 flex-1 rounded border transition-colors ${
                          active
                            ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                            : 'border-[#E4E4E4] bg-white text-[#0A0A0A] hover:border-[#0A0A0A]'
                        }`}
                      >
                        <span className="block text-[13px] font-semibold">
                          {paper.id === 'strip2r' ? 'Strip' : '4R'}
                        </span>
                        <span
                          className={`mt-0.5 block text-[11px] ${
                            active ? 'text-white/60' : 'text-[#6F6F6F]'
                          }`}
                        >
                          {paper.widthIn}×{paper.heightIn} in · 4 foto
                        </span>
                      </button>
                    );
                  })
                : takeOptions.map((option) => {
                    const active = selectedLayout === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSelectedLayout(option as typeof selectedLayout)}
                        aria-pressed={active}
                        className={`h-11 flex-1 rounded border text-[13px] font-semibold transition-colors ${
                          active
                            ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                            : 'border-[#E4E4E4] bg-white text-[#0A0A0A] hover:border-[#0A0A0A]'
                        }`}
                      >
                        {takeCount(option)}
                      </button>
                    );
                  })}
            </div>

            <div className="mt-6 border-t border-[#E4E4E4]">
              <button
                onClick={() => {
                  setNavDir('forward');
                  setView('friends');
                }}
                className="flex w-full items-center justify-between py-4 text-left transition-transform duration-150 active:scale-[0.995]"
              >
                <span>
                  <span className="block text-[18px] font-semibold">Friend list</span>
                  <span className="mt-0.5 block text-[11px] text-[#6F6F6F]">
                    {friends.length === 0
                      ? 'Belum ada teman'
                      : `${onlineCount} dari ${friends.length} online`}
                  </span>
                </span>
                <span className="text-[20px] leading-none text-[#0A0A0A]" aria-hidden="true">›</span>
              </button>
            </div>

            <button
              onClick={() => {
                if (boothMode === 'solo') {
                  setSoloActive(true);
                } else {
                  void createRoom();
                }
              }}
              disabled={creating}
              className="mt-4 h-14 w-full rounded bg-[#0A0A0A] text-[15px] font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#1A1A1A] active:scale-[0.98] disabled:opacity-50"
            >
              {creating ? 'Membuat sesi...' : boothMode === 'solo' ? 'Mulai' : 'Buat sesi'}
            </button>

            <button
              onClick={() => setJoinOpen((open) => !open)}
              className="mt-4 w-full text-center text-[11px] text-[#6F6F6F] transition-colors hover:text-[#0A0A0A]"
            >
              {joinOpen ? 'Tutup' : 'Punya kode? Gabung'}
            </button>

            {joinOpen && (
              <form onSubmit={joinRoom} className="mt-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                    placeholder="KODE"
                    maxLength={6}
                    className="h-11 flex-1 rounded border border-[#E4E4E4] px-3 text-center text-[15px] font-semibold uppercase tracking-[0.3em] placeholder:tracking-[0.2em] placeholder:text-[#A0A0A0] focus:border-[#0A0A0A] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={joinInput.length < 4}
                    className="h-11 rounded border border-[#0A0A0A] px-5 text-[13px] font-semibold transition-colors hover:bg-[#0A0A0A] hover:text-white disabled:opacity-40"
                  >
                    Gabung
                  </button>
                </div>
                {error && <p className="mt-2 text-[12px] text-[#0A0A0A]">{error}</p>}
              </form>
            )}

            <p className="mt-10 text-center text-[11px] text-[#6F6F6F]">Gratis · tanpa akun</p>
          </div>
        ) : (
          <div>
            <p className="text-[13px] text-[#6F6F6F]">Kirim link, atau tempel link teman.</p>

            <div className="mt-4 flex items-center justify-between gap-3 rounded border border-[#E4E4E4] px-4 py-3">
              <span className="min-w-0 truncate text-[13px] font-semibold">{userName}</span>
              <button
                type="button"
                onClick={copyMyFriendLink}
                className="flex shrink-0 items-center gap-1.5 rounded bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1A1A1A]"
              >
                {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedLink ? 'Tersalin' : 'Salin link'}
              </button>
            </div>

            <details className="group mt-3">
              <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6F6F6F] marker:hidden hover:text-[#0A0A0A]">
                Tambah lewat link
                <span className="text-[16px] transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <form onSubmit={handlePasteFriendLink} className="mt-1 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={pasteLinkInput}
                    onChange={(e) => setPasteLinkInput(e.target.value)}
                    placeholder="Tempel link teman"
                    className="h-10 flex-1 rounded border border-[#E4E4E4] px-3 text-[12px] focus:border-[#0A0A0A] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!pasteLinkInput.trim()}
                    className="h-10 rounded border border-[#0A0A0A] px-4 text-[12px] font-semibold transition-colors hover:bg-[#0A0A0A] hover:text-white disabled:opacity-40"
                  >
                    Tambah
                  </button>
                </div>
                {linkAddError && <p className="text-[12px] text-[#0A0A0A]">{linkAddError}</p>}
                {linkAddSuccess && <p className="text-[12px] font-semibold text-[#0A0A0A]">{linkAddSuccess}</p>}
              </form>
            </details>

            <div className="mt-5 border-t border-[#E4E4E4]">
              {friendRows.length === 0 ? (
                <p className="py-8 text-[12.5px] text-[#6F6F6F]">Belum ada teman terhubung.</p>
              ) : (
                <ul>
                  {friendRows.map((row) => (
                    <li key={row.friend.uid} className="flex items-center justify-between gap-3 border-b border-[#E4E4E4] py-4 last:border-b-0">
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            row.isInBooth ? 'bg-[#0A0A0A]' : row.isOnline ? 'bg-[#0A0A0A]' : 'bg-[#C4C4C4]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-semibold">{row.name}</span>
                          <span className="block text-[11px] text-[#6F6F6F]">
                            {row.isInBooth ? 'Di booth' : row.isOnline ? 'Online' : 'Offline'}
                          </span>
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1">
                        {row.isInBooth && row.roomCode ? (
                          <button
                            onClick={() => joinFriendRoom(row.roomCode!)}
                            className="rounded bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            Masuk
                          </button>
                        ) : (
                          <button
                            onClick={() => inviteFriendToPhotobooth(row.friend)}
                            disabled={sendingInviteTo === row.friend.uid}
                            className="rounded border border-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold transition-colors hover:bg-[#0A0A0A] hover:text-white disabled:opacity-40"
                          >
                            {sendingInviteTo === row.friend.uid ? '...' : 'Ajak'}
                          </button>
                        )}
                        <button
                          onClick={() => removeFriend(row.friend.uid)}
                          className="p-2 text-[#A0A0A0] transition-colors hover:text-[#0A0A0A]"
                          title="Hapus teman"
                          aria-label={`Hapus ${row.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Tambah teman dari link */}
      {pendingFriendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5">
          <div className="w-full max-w-xs rounded border border-[#0A0A0A] bg-white p-6">
            <h2 className="text-[18px] font-semibold">Tambah teman</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#6F6F6F]">
              Tambahkan <span className="font-semibold text-[#0A0A0A]">{pendingFriendModal.name}</span> ke daftar teman?
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  setPendingFriendModal(null);
                  if (typeof window !== 'undefined') {
                    window.history.replaceState({}, document.title, window.location.pathname);
                  }
                }}
                className="h-10 flex-1 rounded border border-[#E4E4E4] text-[12.5px] font-semibold text-[#6F6F6F] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
              >
                Batal
              </button>
              <button
                onClick={confirmAddFriendFromModal}
                className="h-10 flex-1 rounded bg-[#0A0A0A] text-[12.5px] font-semibold text-white"
              >
                Tambah
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Undangan masuk */}
      {incomingInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5">
          <div className="w-full max-w-xs rounded border border-[#0A0A0A] bg-white p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6F6F]">Ajakan foto</p>
            <h2 className="mt-2 text-[18px] font-semibold leading-snug">
              {incomingInvite.fromName} mengajak foto bareng.
            </h2>
            <p className="mt-2 text-[11px] text-[#6F6F6F]">Room {incomingInvite.roomCode}</p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={declineInvite}
                className="h-10 flex-1 rounded border border-[#E4E4E4] text-[12.5px] font-semibold text-[#6F6F6F] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
              >
                Tolak
              </button>
              <button
                onClick={acceptInvite}
                className="h-10 flex-1 rounded bg-[#0A0A0A] text-[12.5px] font-semibold text-white"
              >
                Terima
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
