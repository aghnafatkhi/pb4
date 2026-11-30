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
} from '@/lib/store';
import { generateRoomCode } from '@/lib/utils';
import SoloStudio from '@/components/SoloStudio';
import PhotoboothRoom from './PhotoboothRoom';
import { FriendItem, IncomingInvite } from './types';
import { getLocalUid, getLocalName, timestampToMillis, playNotificationSound, ROOM_TTL_MS } from './shared';
import { Check, Copy, Pencil, Trash2, X } from 'lucide-react';

const SOLO_PAPERS = [
  { id: '2-frames' as const, label: '2R', note: '2 pose', height: 62, width: 44 },
  { id: '4-frames' as const, label: '4R', note: '4 pose', height: 44, width: 62 },
];

const DUO_LAYOUTS = [
  { id: '2-frames' as const, label: '2 pose' },
  { id: '3-frames' as const, label: '3 pose' },
  { id: '4-frames' as const, label: '4 pose' },
];

export default function MainApp({ user }: { user: { uid: string } }) {
  const [roomCode, setRoomCode] = useState('');
  const [role, setRole] = useState<'host' | 'guest' | null>(null);
  const [joinInput, setJoinInput] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectedLayout, setSelectedLayout] = useState<'2-frames' | '3-frames' | '4-frames'>('3-frames');
  const [boothMode, setBoothMode] = useState<'solo' | 'duo'>('duo');
  const [soloActive, setSoloActive] = useState(false);

  // Solo only prints 2R (2 poses) or 4R (4 poses in a 2x2 grid).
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
  const [activeTab, setActiveTab] = useState<'booth' | 'friends'>('booth');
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
        setActiveTab('booth');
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
    setActiveTab('friends');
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
        layout={selectedLayout}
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

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 w-full max-w-[460px] items-center justify-between px-5">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center bg-ink font-display text-[12px] font-bold leading-none text-paper">
              F
            </span>
            <span className="font-display text-[15px] font-bold tracking-tight">Fotoyuk</span>
          </div>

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
                className="h-7 w-28 border-b border-ink bg-transparent px-1 font-mono text-[11px] focus:outline-none"
                maxLength={20}
                autoFocus
                aria-label="Nama tampilan"
              />
              <button onClick={saveUserName} className="p-1 text-ink hover:text-accent" aria-label="Simpan nama">
                <Check className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => setIsEditingName(false)} className="p-1 text-muted hover:text-ink" aria-label="Batal ganti nama">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setTempName(userName);
                setIsEditingName(true);
              }}
              className="group -my-1.5 flex items-center gap-1.5 py-1.5 font-mono text-[11px] text-muted transition-colors hover:text-ink"
              title="Ganti nama"
            >
              <span>{userName}</span>
              <Pencil className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[460px] px-5 pb-20 pt-6">
        <nav className="flex gap-7 border-b border-line font-mono text-[11px] uppercase tracking-[0.14em]" aria-label="Bagian studio">
          <button
            onClick={() => setActiveTab('booth')}
            className={`-mb-px border-b-2 pb-2.5 transition-colors ${
              activeTab === 'booth' ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            Foto
          </button>
          <button
            onClick={() => setActiveTab('friends')}
            className={`-mb-px border-b-2 pb-2.5 transition-colors ${
              activeTab === 'friends' ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            Teman{friends.length > 0 ? ` · ${friends.length}` : ''}
          </button>
        </nav>

        {activeTab === 'booth' ? (
          <div>
            <h1 className="mt-6 font-display text-[26px] font-bold leading-tight tracking-[-0.02em]">
              Mau foto sendiri atau berdua?
            </h1>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => switchMode('solo')}
                aria-pressed={boothMode === 'solo'}
                className={`border p-3 text-left transition-colors ${
                  boothMode === 'solo' ? 'border-ink bg-white' : 'border-line hover:border-ink/40'
                }`}
              >
                <span className="flex h-[86px] items-center justify-center" aria-hidden="true">
                  <span className="block border border-ink/25 bg-paper p-1">
                    <span className="block h-5 w-9 bg-[linear-gradient(165deg,#e8dfca,#c3b494)]" />
                    <span className="mt-1 block h-5 w-9 bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]" />
                  </span>
                </span>
                <span className="mt-2 block font-display text-[15px] font-bold">Solo</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">Kertas 2R atau 4R</span>
              </button>

              <button
                type="button"
                onClick={() => switchMode('duo')}
                aria-pressed={boothMode === 'duo'}
                className={`border p-3 text-left transition-colors ${
                  boothMode === 'duo' ? 'border-ink bg-white' : 'border-line hover:border-ink/40'
                }`}
              >
                <span className="flex h-[86px] items-center justify-center" aria-hidden="true">
                  <span className="flex gap-1 border border-ink/25 bg-paper p-1">
                    <span className="block space-y-1">
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className={`block h-4 w-6 ${i % 2 === 0 ? 'bg-[linear-gradient(165deg,#e8dfca,#c3b494)]' : 'bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]'}`}
                        />
                      ))}
                    </span>
                    <span className="block space-y-1">
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className={`block h-4 w-6 ${i % 2 === 0 ? 'bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]' : 'bg-[linear-gradient(165deg,#e8dfca,#c3b494)]'}`}
                        />
                      ))}
                    </span>
                  </span>
                </span>
                <span className="mt-2 block font-display text-[15px] font-bold">Berdua</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">Dua kamera, satu kode</span>
              </button>
            </div>

            {boothMode === 'solo' ? (
              <div className="mt-7">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Ukuran kertas</p>
                <div className="mt-3 flex items-end gap-3">
                  {SOLO_PAPERS.map((paper) => {
                    const active = selectedLayout === paper.id;
                    return (
                      <button
                        key={paper.id}
                        type="button"
                        onClick={() => setSelectedLayout(paper.id)}
                        aria-pressed={active}
                        className={`flex flex-col items-center gap-2 border px-4 py-3 transition-colors ${
                          active ? 'border-ink bg-white' : 'border-line hover:border-ink/40'
                        }`}
                      >
                        <span
                          className={`block border ${active ? 'border-ink/40' : 'border-ink/20'} bg-white p-[3px]`}
                          style={{ width: paper.width, height: paper.height }}
                          aria-hidden="true"
                        >
                          <span className="flex h-full gap-[2px]">
                            <span className="flex-1 bg-[linear-gradient(165deg,#e8dfca,#c3b494)]" />
                            <span className="flex-1 bg-[linear-gradient(165deg,#dbe0cf,#9fb098)]" />
                          </span>
                        </span>
                        <span className="font-display text-[13px] font-bold leading-none">{paper.label}</span>
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">{paper.note}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => setSoloActive(true)}
                  className="mt-7 w-full bg-accent px-6 py-3.5 text-[14px] font-semibold text-white shadow-[4px_4px_0_#2a251f] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#2a251f]"
                >
                  Mulai foto
                </button>
              </div>
            ) : (
              <div className="mt-7">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Jumlah pose</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {DUO_LAYOUTS.map((layout) => {
                    const active = selectedLayout === layout.id;
                    const poses = Number(layout.id.charAt(0));
                    return (
                      <button
                        key={layout.id}
                        type="button"
                        onClick={() => setSelectedLayout(layout.id)}
                        aria-pressed={active}
                        className={`border px-3 py-3 text-left transition-colors ${
                          active ? 'border-ink bg-white' : 'border-line hover:border-ink/40'
                        }`}
                      >
                        <span className="flex h-14 flex-col justify-center gap-[3px]" aria-hidden="true">
                          {Array.from({ length: poses }).map((_, i) => (
                            <span key={i} className="flex gap-[3px]">
                              <span className={`h-2 flex-1 ${active ? 'bg-sage' : 'bg-ink/15'}`} />
                              <span className={`h-2 flex-1 ${active ? 'bg-sage/60' : 'bg-ink/10'}`} />
                            </span>
                          ))}
                        </span>
                        <span className="mt-2 block font-mono text-[10.5px] uppercase tracking-[0.08em]">
                          {layout.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={createRoom}
                  disabled={creating}
                  className="mt-6 w-full bg-accent px-6 py-3.5 text-[14px] font-semibold text-white shadow-[4px_4px_0_#2a251f] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#2a251f] disabled:opacity-60"
                >
                  {creating ? 'Membuat sesi...' : 'Buat sesi'}
                </button>

                <form onSubmit={joinRoom} className="mt-8 border-t border-line pt-6">
                  <label
                    htmlFor="join-code"
                    className="block font-mono text-[10px] uppercase tracking-[0.16em] text-muted"
                  >
                    Punya kode dari teman?
                  </label>
                  <div className="mt-3 flex gap-2">
                    <input
                      id="join-code"
                      type="text"
                      value={joinInput}
                      onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                      placeholder="KODE"
                      maxLength={6}
                      inputMode="text"
                      className="h-11 flex-1 border border-line bg-white px-3 text-center font-mono text-[15px] font-medium uppercase tracking-[0.3em] placeholder:tracking-[0.2em] placeholder:text-muted/60 focus:border-ink focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={joinInput.length < 4}
                      className="h-11 border border-ink px-5 text-[13px] font-semibold transition-colors hover:bg-ink hover:text-paper disabled:opacity-40"
                    >
                      Gabung
                    </button>
                  </div>
                  {error && <p className="mt-2 text-[12px] text-accent">{error}</p>}
                </form>

                {friendRows.length > 0 && (
                  <div className="mt-8 border-t border-line pt-6">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Ajak teman</p>
                    <ul className="mt-2">
                      {friendRows.slice(0, 3).map((row) => (
                        <li key={row.friend.uid} className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                row.isInBooth ? 'bg-accent' : row.isOnline ? 'bg-sage' : 'bg-ink/25'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate text-[13px] font-medium">{row.name}</span>
                          </span>
                          {row.isInBooth && row.roomCode ? (
                            <button
                              onClick={() => joinFriendRoom(row.roomCode!)}
                              className="shrink-0 border border-sage px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors hover:bg-sage hover:text-ink"
                            >
                              Masuk
                            </button>
                          ) : (
                            <button
                              onClick={() => inviteFriendToPhotobooth(row.friend)}
                              disabled={sendingInviteTo === row.friend.uid}
                              className="shrink-0 border border-line px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                            >
                              {sendingInviteTo === row.friend.uid ? '...' : 'Ajak'}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div>
            <h1 className="mt-6 font-display text-[26px] font-bold leading-tight tracking-[-0.02em]">
              Teman
            </h1>
            <p className="mt-1.5 text-[12.5px] text-muted">
              Kirim link profilmu, atau tempel link dari teman.
            </p>

            <div className="mt-5 flex items-center justify-between gap-3 border border-line px-3 py-3">
              <span className="min-w-0 truncate font-mono text-[11px] text-muted">
                {userName}
              </span>
              <button
                type="button"
                onClick={copyMyFriendLink}
                className="flex shrink-0 items-center gap-1.5 border border-ink px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors hover:bg-ink hover:text-paper"
              >
                {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedLink ? 'Tersalin' : 'Salin link'}
              </button>
            </div>

            <details className="group mt-3">
              <summary className="flex cursor-pointer list-none items-center justify-between py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted marker:hidden hover:text-ink">
                Tambah lewat link
                <span className="transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <form onSubmit={handlePasteFriendLink} className="mt-1 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={pasteLinkInput}
                    onChange={(e) => setPasteLinkInput(e.target.value)}
                    placeholder="Tempel link teman"
                    className="h-10 flex-1 border border-line bg-white px-3 text-[12px] focus:border-ink focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!pasteLinkInput.trim()}
                    className="h-10 border border-ink px-4 text-[12px] font-semibold transition-colors hover:bg-ink hover:text-paper disabled:opacity-40"
                  >
                    Tambah
                  </button>
                </div>
                {linkAddError && <p className="text-[12px] text-accent">{linkAddError}</p>}
                {linkAddSuccess && <p className="text-[12px] font-medium text-ink">{linkAddSuccess}</p>}
              </form>
            </details>

            <div className="mt-7 border-t border-line pt-5">
              {friendRows.length === 0 ? (
                <p className="py-6 text-[12.5px] text-muted">Belum ada teman terhubung.</p>
              ) : (
                <ul>
                  {friendRows.map((row) => (
                    <li
                      key={row.friend.uid}
                      className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-b-0"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            row.isInBooth ? 'bg-accent' : row.isOnline ? 'bg-sage' : 'bg-ink/20'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-medium">{row.name}</span>
                          <span className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">
                            {row.isInBooth ? 'Di booth' : row.isOnline ? 'Online' : 'Offline'}
                          </span>
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1">
                        {row.isInBooth && row.roomCode ? (
                          <button
                            onClick={() => joinFriendRoom(row.roomCode!)}
                            className="border border-sage px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors hover:bg-sage hover:text-ink"
                          >
                            Masuk
                          </button>
                        ) : (
                          <button
                            onClick={() => inviteFriendToPhotobooth(row.friend)}
                            disabled={sendingInviteTo === row.friend.uid}
                            className="border border-line px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                          >
                            {sendingInviteTo === row.friend.uid ? '...' : 'Ajak'}
                          </button>
                        )}
                        <button
                          onClick={() => removeFriend(row.friend.uid)}
                          className="p-1.5 text-muted transition-colors hover:text-accent"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-5">
          <div className="w-full max-w-xs border border-ink bg-paper p-6">
            <h2 className="font-display text-[18px] font-bold">Tambah teman</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              Tambahkan <span className="font-semibold text-ink">{pendingFriendModal.name}</span> ke daftar teman?
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  setPendingFriendModal(null);
                  if (typeof window !== 'undefined') {
                    window.history.replaceState({}, document.title, window.location.pathname);
                  }
                }}
                className="h-10 flex-1 border border-line text-[12.5px] font-semibold text-muted transition-colors hover:border-ink hover:text-ink"
              >
                Batal
              </button>
              <button
                onClick={confirmAddFriendFromModal}
                className="h-10 flex-1 bg-ink text-[12.5px] font-semibold text-paper transition-colors hover:bg-ink/90"
              >
                Tambah
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Undangan masuk */}
      {incomingInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-5">
          <div className="w-full max-w-xs border border-ink bg-paper p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Ajakan foto</p>
            <h2 className="mt-2 font-display text-[18px] font-bold leading-snug">
              {incomingInvite.fromName} mengajak foto bareng.
            </h2>
            <p className="mt-2 font-mono text-[11px] text-muted">Room {incomingInvite.roomCode}</p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={declineInvite}
                className="h-10 flex-1 border border-line text-[12.5px] font-semibold text-muted transition-colors hover:border-ink hover:text-ink"
              >
                Tolak
              </button>
              <button
                onClick={acceptInvite}
                className="h-10 flex-1 bg-accent text-[12.5px] font-semibold text-white transition-colors hover:bg-accent/90"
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
