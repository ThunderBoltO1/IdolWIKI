import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Edit2, Loader2, UserMinus, UserPlus, Check, Flag, Reply, Send, Star, MessageSquare, Facebook, Instagram, Youtube } from 'lucide-react';
import { addDoc, arrayUnion, collection, doc, getDoc, onSnapshot, query, serverTimestamp, where, deleteDoc, setDoc, increment, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { cn } from '../lib/utils';
import { convertDriveLink } from '../lib/storage';
import { UserAvatar } from './UserAvatar';
import { IdolCard } from './IdolCard';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage, useTranslation } from '../context/LanguageContext';
import { ConfirmationModal } from './ConfirmationModal';
import { BackgroundShapes } from './BackgroundShapes';

const XIcon = ({ size = 16, className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="0" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const TiktokIcon = ({ size = 16, className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="0" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
  </svg>
);

function getRelativeTime(timestamp) {
  if (!timestamp) return 'Just now';
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'Just now';
}

export function PublicProfilePage({ idols = [], groups = [], onSelectIdol, onFavoriteIdol, onEditIdol }) {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { lang } = useLanguage();
  const t = useTranslation();

  const normalizedUsername = useMemo(() => (username || '').toLowerCase().trim(), [username]);

  const [profileUid, setProfileUid] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const isSelf = !!user?.uid && !!profileUid && user.uid === profileUid;

  const [friendsDocExists, setFriendsDocExists] = useState(false);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);
  const [friendCount, setFriendCount] = useState(0);

  const [wallPosts, setWallPosts] = useState([]);
  const [activeTab, setActiveTab] = useState('board'); // 'board' | 'idolFav'
  const [postAuthors, setPostAuthors] = useState({});
  const [newPost, setNewPost] = useState('');
  const [posting, setPosting] = useState(false);
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  // Modal State
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
    singleButton: true,
    onConfirm: null,
    confirmText: 'OK'
  });

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setLoading(true);
      setLoadError(null);
      setProfileUid(null);
      setProfile(null);

      if (!normalizedUsername) {
        setLoadError('Username not found');
        setLoading(false);
        return;
      }

      try {
        const usernameSnap = await getDoc(doc(db, 'usernames', normalizedUsername));
        if (!usernameSnap.exists()) {
          if (!cancelled) {
            setLoadError('User not found');
            setLoading(false);
          }
          return;
        }

        const uid = usernameSnap.data()?.uid;
        if (!uid) {
          if (!cancelled) {
            setLoadError('User not found');
            setLoading(false);
          }
          return;
        }

        if (!cancelled) {
          setProfileUid(uid);
          setLoading(false);
        }
      } catch (err) {
        console.error('Load username error:', err);
        if (!cancelled) {
          setLoadError('Failed to load user');
          setLoading(false);
        }
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [normalizedUsername]);

  useEffect(() => {
    if (!profileUid) return;

    // ใช้ onSnapshot เพื่อให้อัปเดตรูปโปรไฟล์ ชื่อ bio และข้อมูลอื่น ๆ แบบ real-time ไม่ติด cache เก่าจาก IndexedDB
    const unsubProfile = onSnapshot(
      doc(db, 'users', profileUid),
      (profileDoc) => {
        if (profileDoc.exists()) {
          setProfile({ uid: profileDoc.id, ...profileDoc.data() });
        } else {
          setProfile(null);
        }
      },
      (err) => {
        console.error('Load profile error:', err);
        setProfile(null);
      }
    );

    return () => unsubProfile();
  }, [profileUid]);

  useEffect(() => {
    if (!user?.uid || !profileUid || user.uid === profileUid) {
      setFriendsDocExists(false);
      return;
    }

    const unsub = onSnapshot(doc(db, 'users', user.uid, 'friends', profileUid), (docSnap) => {
      setFriendsDocExists(docSnap.exists());
    }, (err) => {
      console.error('Friends doc error:', err);
      setFriendsDocExists(false);
    });

    const reqId = `${user.uid}__${profileUid}`;
    const unsubReq = onSnapshot(doc(db, 'friendRequests', reqId), (docSnap) => {
      setHasPendingRequest(docSnap.exists() && docSnap.data().status === 'pending');
    });

    return () => {
      unsub();
      unsubReq();
    };
  }, [user?.uid, profileUid]);

  useEffect(() => {
    if (!profileUid) return;
    if (isSelf && user?.uid) {
      const unsubCount = onSnapshot(
        collection(db, 'users', user.uid, 'friends'),
        (snap) => setFriendCount(snap.size),
        () => setFriendCount(profile?.friendCount || 0)
      );
      return () => unsubCount();
    }
    // ป้องกันกรณี friendCount ในเอกสารยังไม่อัปเดตแต่เป็นเพื่อนกันอยู่จริง
    setFriendCount(Math.max(profile?.friendCount || 0, friendsDocExists ? 1 : 0));
  }, [profile, profileUid, isSelf, user?.uid, friendsDocExists]);

  useEffect(() => {
    if (!profileUid) return;

    const q = query(
      collection(db, 'comments'),
      where('targetType', '==', 'user'),
      where('targetId', '==', profileUid)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => {
          const timeA = a.createdAt?.toMillis?.() || 0;
          const timeB = b.createdAt?.toMillis?.() || 0;
          return timeB - timeA;
        });
        setWallPosts(items);
      },
      (err) => {
        console.error('Wall posts error:', err);
      }
    );

    return () => unsub();
  }, [profileUid]);

  // ดึงรูปโปรไฟล์และชื่อล่าสุดของผู้โพสต์และผู้ตอบกลับแต่ละคนจาก users/{uid}
  useEffect(() => {
    const uids = new Set();
    wallPosts.forEach((p) => {
      if (p.userId) uids.add(p.userId);
      (p.replies || []).forEach((r) => {
        if (r.userId) uids.add(r.userId);
      });
    });
    const missing = [...uids].filter((uid) => !postAuthors[uid]);
    if (missing.length === 0) return;

    let cancelled = false;
    Promise.all(
      missing.map(async (uid) => {
        try {
          const snap = await getDoc(doc(db, 'users', uid));
          if (snap.exists()) {
            const d = snap.data();
            return [uid, { avatar: d.avatar || '', name: d.name || '', username: d.username || '' }];
          }
        } catch (_) {}
        return [uid, null];
      })
    ).then((entries) => {
      if (cancelled) return;
      setPostAuthors((prev) => {
        const next = { ...prev };
        entries.forEach(([uid, data]) => {
          if (data) next[uid] = data;
        });
        return next;
      });
    });

    return () => { cancelled = true; };
  }, [wallPosts, postAuthors]);

  const canPost = !!user?.uid && (isSelf || friendsDocExists);

  const handlePost = async () => {
    if (!canPost || !newPost.trim() || !profileUid) return;

    const postText = newPost.trim();
    setPosting(true);
    try {
      await addDoc(collection(db, 'comments'), {
        targetType: 'user',
        targetId: profileUid,
        userId: user.uid,
        user: user.name || user.email || 'Anonymous',
        username: (user.username || '').toLowerCase().trim(),
        avatar: user.avatar || '',
        text: postText,
        createdAt: serverTimestamp(),
        likes: 0,
        likedBy: [],
      });

      // แจ้งเตือนเจ้าของโปรไฟล์เมื่อมีคนอื่นมาโพสต์บนหน้าโปรไฟล์
      if (!isSelf) {
        try {
          await addDoc(collection(db, 'notifications'), {
            recipientId: profileUid,
            senderId: user.uid,
            senderName: user.name || user.username || user.email || 'Someone',
            senderAvatar: user.avatar || '',
            type: 'profile_post',
            targetType: 'user',
            targetId: (profile?.username || username || '').toLowerCase().trim(),
            title: 'New wall post',
            text: `${user.name || user.username || 'Someone'} posted on your profile: "${postText.slice(0, 80)}"`,
            read: false,
            createdAt: serverTimestamp(),
          });
        } catch (notifErr) {
          console.warn('Failed to send profile post notification:', notifErr);
        }
      }

      setNewPost('');
    } catch (err) {
      console.error('Post wall error:', err);
      setModalConfig({
        isOpen: true,
        title: 'Error',
        message: 'Failed to post',
        type: 'danger'
      });
    } finally {
      setPosting(false);
    }
  };

  const handleReply = async (post) => {
    const text = replyText.trim();
    if (!canPost || !text || !user?.uid || !post?.id) return;

    setReplying(true);
    try {
      const replyItem = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        userId: user.uid,
        user: user.name || user.username || user.email || 'Anonymous',
        username: (user.username || '').toLowerCase().trim(),
        avatar: user.avatar || '',
        text,
        createdAt: Date.now(),
      };

      await updateDoc(doc(db, 'comments', post.id), {
        replies: arrayUnion(replyItem),
      });

      // แจ้งเตือนเจ้าของโพสต์เมื่อมีคนอื่นมาตอบกลับ
      if (post.userId && post.userId !== user.uid) {
        try {
          await addDoc(collection(db, 'notifications'), {
            recipientId: post.userId,
            senderId: user.uid,
            senderName: user.name || user.username || user.email || 'Someone',
            senderAvatar: user.avatar || '',
            type: 'profile_reply',
            targetType: 'user',
            targetId: (profile?.username || username || '').toLowerCase().trim(),
            title: 'New reply',
            text: `${user.name || user.username || 'Someone'} replied to your post: "${text.slice(0, 80)}"`,
            read: false,
            createdAt: serverTimestamp(),
          });
        } catch (notifErr) {
          console.warn('Failed to send reply notification:', notifErr);
        }
      }

      setReplyText('');
      setReplyingToId(null);
    } catch (err) {
      console.error('Reply error:', err);
      setModalConfig({
        isOpen: true,
        title: lang === 'th' ? 'เกิดข้อผิดพลาด' : 'Error',
        message: lang === 'th' ? 'ส่งคำตอบกลับไม่สำเร็จ' : 'Failed to send reply',
        type: 'danger',
      });
    } finally {
      setReplying(false);
    }
  };

  const handleAddFriend = async () => {
    if (!user?.uid || !profileUid) return;
    try {
      const reqId = `${user.uid}__${profileUid}`;
      const reqRef = doc(db, 'friendRequests', reqId);

      const reqSnap = await getDoc(reqRef);
      if (reqSnap.exists()) {
        const data = reqSnap.data();
        if (data.status === 'pending') return;
        if (data.status === 'accepted') return;
        await deleteDoc(reqRef);
      }

      await setDoc(reqRef, {
        fromUid: user.uid,
        toUid: profileUid,
        fromUsername: (user.username || '').toLowerCase().trim(),
        fromName: user.name || '',
        fromAvatar: user.avatar || '',
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      setModalConfig({
        isOpen: true,
        title: 'Request Sent',
        message: 'Friend request sent successfully!',
        type: 'success'
      });
    } catch (err) {
      console.error('Add friend error:', err);
      if (err.code === 'permission-denied') {
        setModalConfig({
          isOpen: true,
          title: 'Permission Denied',
          message: 'Please check Firestore Security Rules.',
          type: 'danger'
        });
      } else {
        setModalConfig({
          isOpen: true,
          title: 'Error',
          message: 'Failed to send friend request',
          type: 'danger'
        });
      }
    }
  };

  const handleUnfriend = async () => {
    setModalConfig({
      isOpen: true,
      title: 'Unfriend',
      message: 'Are you sure you want to unfriend this user?',
      type: 'danger',
      singleButton: false,
      confirmText: 'Unfriend',
      onConfirm: executeUnfriend
    });
  };

  const executeUnfriend = async () => {
    try {
      // 1. Remove from current user's friend list
      await deleteDoc(doc(db, 'users', user.uid, 'friends', profileUid));
      await updateDoc(doc(db, 'users', user.uid), { friendCount: increment(-1) });
    } catch (err) {
      console.error('Unfriend error:', err);
      // Error handling
      return;
    }

    try {
      // 2. Try to remove from the other user's friend list
      await deleteDoc(doc(db, 'users', profileUid, 'friends', user.uid));
      await updateDoc(doc(db, 'users', profileUid), { friendCount: increment(-1) });
    } catch (e) {
      console.warn('Failed to remove from friend\'s list (expected if restricted)', e);
    }
  };

  const handleReportUser = () => {
    setModalConfig({
      isOpen: true,
      title: 'Report User',
      message: 'Are you sure you want to report this user?',
      type: 'danger',
      singleButton: false,
      confirmText: 'Report',
      onConfirm: executeReportUser
    });
  };

  const executeReportUser = async () => {
    try {
      await addDoc(collection(db, 'reports'), {
        targetId: profileUid,
        targetType: 'user',
        reportedBy: user.uid,
        createdAt: serverTimestamp(),
        status: 'pending'
      });
      setModalConfig({
        isOpen: true,
        title: 'Report Sent',
        message: 'Thank you. We will review this user.',
        type: 'success'
      });
    } catch (error) {
      console.error("Error reporting user:", error);
      setModalConfig({
        isOpen: true,
        title: 'Error',
        message: 'Failed to send report.',
        type: 'danger'
      });
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex items-center justify-center">
        <div className={cn(
          'px-6 py-4 rounded-2xl border flex items-center gap-3',
          theme === 'dark' ? 'border-white/10 bg-slate-900/40 text-white' : 'border-slate-200 bg-white text-slate-900'
        )}>
          <Loader2 size={18} className="animate-spin" />
          <span className="text-xs font-black uppercase tracking-widest">Loading profile</span>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <button
          type="button"
          onClick={() => navigate('/')}
          className={cn(
            'p-3 rounded-2xl transition-all active:scale-95 shadow-sm border',
            theme === 'dark'
              ? 'bg-slate-800 border-white/5 hover:bg-slate-700 text-white'
              : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-900'
          )}
        >
          <ArrowLeft size={20} />
        </button>

        <div className={cn(
          'mt-8 rounded-[40px] p-10 border text-center',
          theme === 'dark' ? 'bg-slate-900/40 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
        )}>
          <p className={cn('text-sm font-black uppercase tracking-widest', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <BackgroundShapes image={profile?.avatar} />
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className={cn(
            'p-3 rounded-2xl transition-all active:scale-95 shadow-sm border',
            theme === 'dark'
              ? 'bg-slate-800 border-white/5 hover:bg-slate-700 text-white'
              : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-900'
          )}
        >
          <ArrowLeft size={20} />
        </button>

        <div className={cn('text-xs font-bold', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>
          {isSelf ? t('profile.yourWall') : `@${normalizedUsername}`}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-8 items-start">
        <aside className="lg:sticky lg:top-24">
          <div className={cn(
            'rounded-[32px] border overflow-hidden',
            theme === 'dark' ? 'bg-slate-900/40 border-white/10' : 'bg-white border-slate-200'
          )}>
            <div className={cn(
              'p-6 border-b',
              theme === 'dark' ? 'border-white/10' : 'border-slate-200'
            )}>
              <div className="flex items-start gap-4">
                <UserAvatar
                  src={profile?.avatar}
                  name={profile?.name}
                  username={normalizedUsername}
                  className="w-16 h-16 rounded-2xl border border-slate-200/70 dark:border-white/10"
                  textClassName="text-xl font-black"
                />

                <div className="min-w-0 flex-1">
                  <h1 className={cn('text-lg md:text-xl font-black tracking-tight truncate', theme === 'dark' ? 'text-white' : 'text-slate-900')}>
                    {profile?.name || normalizedUsername}
                  </h1>
                  <p className={cn('mt-1 text-[10px] font-black uppercase tracking-widest', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>
                    @{normalizedUsername}
                  </p>
                </div>
              </div>

              <p className={cn('mt-4 text-sm leading-relaxed whitespace-pre-wrap', theme === 'dark' ? 'text-slate-300' : 'text-slate-700')}>
                {profile?.bio || t('profile.noBioYet')}
              </p>

              {(profile?.facebook || profile?.instagram || profile?.twitter || profile?.tiktok || profile?.youtube) && (
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  {profile?.facebook && (
                    <a href={profile.facebook} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-[#1877F2] text-white" : "bg-slate-100 hover:bg-[#1877F2] text-slate-600 hover:text-white")} aria-label="Facebook">
                      <Facebook size={16} />
                    </a>
                  )}
                  {profile?.instagram && (
                    <a href={profile.instagram} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-[#E4405F] text-white" : "bg-slate-100 hover:bg-[#E4405F] text-slate-600 hover:text-white")} aria-label="Instagram">
                      <Instagram size={16} />
                    </a>
                  )}
                  {profile?.twitter && (
                    <a href={profile.twitter} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-[#1DA1F2] text-white" : "bg-slate-100 hover:bg-[#1DA1F2] text-slate-600 hover:text-white")} aria-label="X / Twitter">
                      <XIcon size={16} />
                    </a>
                  )}
                  {profile?.tiktok && (
                    <a href={profile.tiktok} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-white hover:text-black text-white" : "bg-slate-100 hover:bg-black hover:text-white text-slate-600")} aria-label="TikTok">
                      <TiktokIcon size={16} />
                    </a>
                  )}
                  {profile?.youtube && (
                    <a href={profile.youtube} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-[#FF0000] text-white" : "bg-slate-100 hover:bg-[#FF0000] text-slate-600 hover:text-white")} aria-label="YouTube">
                      <Youtube size={16} />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="p-6 space-y-3">
              <div className={cn(
                'rounded-2xl border p-4 text-center',
                theme === 'dark' ? 'border-white/10 bg-slate-950/30' : 'border-slate-200 bg-slate-50'
              )}>
                <div className={cn('text-[10px] font-black uppercase tracking-widest', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>
                  {t('profile.friends')}
                </div>
                <div className={cn('mt-1 text-2xl font-black', theme === 'dark' ? 'text-white' : 'text-slate-900')}>
                  {friendCount}
                </div>
              </div>

              {isSelf ? (
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className={cn(
                    'w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-widest border transition-colors',
                    'border-transparent bg-brand-purple text-white hover:bg-brand-purple/90'
                  )}
                >
                  <Edit2 size={14} /> {t('userMenu.editProfile')}
                </button>
              ) : !user?.uid ? (
                <div className={cn('text-xs font-bold', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>
                  {t('profile.loginToPost')}
                </div>
              ) : friendsDocExists ? (
                <button
                  type="button"
                  onClick={handleUnfriend}
                  className={cn(
                    'w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-widest border transition-colors',
                    theme === 'dark' ? 'border-red-500/50 text-red-400 hover:bg-red-500/10' : 'border-red-200 text-red-600 hover:bg-red-50'
                  )}
                >
                  <UserMinus size={14} /> {t('profile.unfriend')}
                </button>
              ) : hasPendingRequest ? (
                <button
                  type="button"
                  disabled
                  className={cn(
                    'w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-widest border transition-colors opacity-50 cursor-not-allowed',
                    theme === 'dark' ? 'border-white/10 text-white' : 'border-slate-200 text-slate-900'
                  )}
                >
                  <Check size={14} /> {t('profile.requestSent')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleAddFriend}
                  className={cn(
                    'w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-widest border transition-colors',
                    'border-transparent bg-brand-pink text-white hover:bg-brand-pink/90'
                  )}
                >
                  <UserPlus size={14} /> {t('profile.addFriend')}
                </button>
              )}

              {!isSelf && user?.uid && (
                <button
                  type="button"
                  onClick={handleReportUser}
                  className={cn(
                    'w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-widest border transition-colors',
                    theme === 'dark' ? 'border-white/10 text-slate-400 hover:text-red-400 hover:bg-white/5' : 'border-slate-200 text-slate-500 hover:text-red-500 hover:bg-slate-50'
                  )}
                >
                  <Flag size={14} /> {t('profile.reportUser')}
                </button>
              )}

              <div className={cn(
                'rounded-2xl border p-4',
                theme === 'dark' ? 'border-white/10 bg-slate-950/30' : 'border-slate-200 bg-slate-50'
              )}>
                <div className={cn('text-[10px] font-black uppercase tracking-widest', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>
                  {t('profile.postingRules')}
                </div>
                <div className={cn('mt-2 text-xs font-medium leading-relaxed', theme === 'dark' ? 'text-slate-300' : 'text-slate-700')}>
                  {isSelf ? t('profile.ruleSelf') : friendsDocExists ? t('profile.ruleFriend') : t('profile.ruleNotFriend')}
                </div>
              </div>
            </div>
          </div>
        </aside>

        <section className="space-y-4">
          {/* Profile Tabs: Fan Talk Board & Idol Fav */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('board')}
              className={cn(
                'px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 border',
                activeTab === 'board'
                  ? 'bg-brand-pink text-white border-transparent shadow-lg shadow-brand-pink/20'
                  : theme === 'dark'
                    ? 'bg-slate-900/40 text-slate-400 hover:bg-white/10 hover:text-white border-white/10'
                    : 'bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border-slate-200'
              )}
            >
              <MessageSquare size={14} />
              {t('profile.fanTalkBoard')}
              <span className="opacity-70">({wallPosts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('idolFav')}
              className={cn(
                'px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 border',
                activeTab === 'idolFav'
                  ? 'bg-brand-pink text-white border-transparent shadow-lg shadow-brand-pink/20'
                  : theme === 'dark'
                    ? 'bg-slate-900/40 text-slate-400 hover:bg-white/10 hover:text-white border-white/10'
                    : 'bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border-slate-200'
              )}
            >
              <Star size={14} />
              Idol Fav
              <span className="opacity-70">
                ({idols.filter((i) => profileUid && (i.favoritedBy || []).includes(profileUid)).length})
              </span>
            </button>
          </div>

          {activeTab === 'idolFav' ? (
            <div className={cn(
              'rounded-[32px] border p-6 md:p-8',
              theme === 'dark' ? 'bg-slate-900/40 border-white/10' : 'bg-white border-slate-200'
            )}>
              {(() => {
                const favIdols = idols.filter((i) => profileUid && (i.favoritedBy || []).includes(profileUid));
                if (favIdols.length === 0) {
                  return (
                    <div className={cn(
                      'text-center py-14 rounded-2xl border',
                      theme === 'dark' ? 'border-white/5 bg-slate-950/30' : 'border-slate-200 bg-slate-50'
                    )}>
                      <Star size={36} className={cn('mx-auto mb-3', theme === 'dark' ? 'text-slate-600' : 'text-slate-300')} />
                      <p className={cn('font-bold text-sm', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>
                        {lang === 'th' ? 'ยังไม่มีไอดอลที่ชื่นชอบ' : 'No favorite idols yet'}
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="grid gap-5 md:gap-6" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))' }}>
                    {favIdols.map((idol) => (
                      <IdolCard
                        key={idol.id}
                        idol={idol}
                        groups={groups}
                        onClick={onSelectIdol}
                        onLike={onFavoriteIdol}
                        onEdit={isSelf ? onEditIdol : undefined}
                      />
                    ))}
                  </div>
                );
              })()}
            </div>
          ) : (
          <>
          <div className={cn(
            'rounded-[32px] border overflow-hidden',
            theme === 'dark' ? 'bg-slate-900/40 border-white/10' : 'bg-white border-slate-200'
          )}>
            <div className={cn(
              'px-6 py-5 border-b flex items-center justify-between gap-4',
              theme === 'dark' ? 'border-white/10' : 'border-slate-200'
            )}>
              <div>
                <h2 className={cn('text-sm font-black uppercase tracking-widest', theme === 'dark' ? 'text-white' : 'text-slate-900')}>{t('profile.fanTalkBoard')}</h2>
                <div className={cn('mt-1 text-[10px] font-bold uppercase tracking-widest', theme === 'dark' ? 'text-slate-500' : 'text-slate-500')}>
                  {wallPosts.length} {t('profile.postsCount')}
                </div>
              </div>
              <div className={cn('text-xs font-bold', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>
                {canPost ? t('profile.youCanPost') : t('profile.readOnly')}
              </div>
            </div>

            <div className="p-6 space-y-4">
              <textarea
                value={newPost}
                onChange={(e) => setNewPost(e.target.value)}
                placeholder={canPost ? t('profile.writeSomething') : t('profile.addFriendToPost')}
                disabled={!canPost || posting}
                rows={4}
                className={cn(
                  'w-full rounded-3xl p-5 focus:outline-none border transition-all text-sm font-medium resize-none',
                  theme === 'dark'
                    ? 'bg-slate-950/30 border-white/10 focus:border-brand-pink text-white disabled:opacity-60'
                    : 'bg-slate-50 border-slate-200 focus:border-brand-pink text-slate-900 disabled:opacity-60'
                )}
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handlePost}
                  disabled={!canPost || posting || !newPost.trim()}
                  className={cn(
                    'px-8 py-3 rounded-2xl font-black uppercase text-xs tracking-[0.2em] transition-all active:scale-95',
                    'border-transparent bg-brand-pink text-white hover:bg-brand-pink/90',
                    (!canPost || posting || !newPost.trim()) && 'opacity-60'
                  )}
                >
                  {posting ? (
                    <span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> {lang === 'th' ? 'กำลังโพสต์...' : 'Posting...'}</span>
                  ) : (
                    t('profile.post')
                  )}
                </button>
              </div>
            </div>
          </div>

          {wallPosts.length === 0 ? (
            <div className={cn(
              'rounded-[32px] border p-10 text-center',
              theme === 'dark' ? 'bg-slate-900/40 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
            )}>
              <p className={cn('text-sm font-black uppercase tracking-widest', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>{t('profile.noPostsYet')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {wallPosts.map((post, idx) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    'rounded-[32px] border overflow-hidden',
                    theme === 'dark' ? 'bg-slate-900/40 border-white/10' : 'bg-white border-slate-200'
                  )}
                >
                  <div className={cn(
                    'px-6 py-4 border-b flex items-center justify-between gap-4',
                    theme === 'dark' ? 'border-white/10' : 'border-slate-200'
                  )}>
                    <div className="flex items-center gap-3 min-w-0">
                      {(() => {
                        const liveAuthor = (post.userId === profileUid && profile)
                          ? profile
                          : (post.userId === user?.uid && user)
                            ? user
                            : postAuthors[post.userId];
                        return (
                          <UserAvatar
                            src={liveAuthor?.avatar || post.avatar}
                            name={liveAuthor?.name || post.user}
                            username={liveAuthor?.username || post.username}
                            className="w-10 h-10 rounded-full border border-slate-200/70 dark:border-white/10"
                            textClassName="text-sm font-bold"
                          />
                        );
                      })()}
                      <div className="min-w-0 flex-1">
                        {(() => {
                          const liveAuthor = (post.userId === profileUid && profile)
                            ? profile
                            : (post.userId === user?.uid && user)
                              ? user
                              : postAuthors[post.userId];
                          const displayName = liveAuthor?.name || post.user || 'Anonymous';
                          const displayUsername = (liveAuthor?.username || post.username || '').toLowerCase().trim();
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                if (!displayUsername) return;
                                navigate(`/u/${displayUsername}`);
                              }}
                              className={cn(
                                'text-sm font-black hover:underline truncate',
                                theme === 'dark' ? 'text-white' : 'text-slate-900',
                                !displayUsername && 'pointer-events-none'
                              )}
                            >
                              {displayName}
                            </button>
                          );
                        })()}
                        <div className={cn('mt-1 text-[10px] font-bold uppercase tracking-widest', theme === 'dark' ? 'text-slate-500' : 'text-slate-500')}>
                          {getRelativeTime(post.createdAt?.toMillis?.())}
                        </div>
                      </div>
                    </div>

                    <div className={cn(
                      'text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border',
                      theme === 'dark' ? 'border-white/10 text-slate-300 bg-slate-950/30' : 'border-slate-200 text-slate-600 bg-slate-50'
                    )}>
                      #{wallPosts.length - idx}
                    </div>
                  </div>

                  <div className={cn('p-6 text-sm leading-relaxed whitespace-pre-wrap', theme === 'dark' ? 'text-slate-300' : 'text-slate-700')}>
                    {post.text}
                  </div>

                  {/* Replies list */}
                  {(post.replies || []).length > 0 && (
                    <div className={cn(
                      'px-6 pb-4 space-y-3 border-t pt-4',
                      theme === 'dark' ? 'border-white/5 bg-slate-950/20' : 'border-slate-100 bg-slate-50/60'
                    )}>
                      {(post.replies || []).map((reply) => {
                        const liveReplyAuthor = (reply.userId === profileUid && profile)
                          ? profile
                          : (reply.userId === user?.uid && user)
                            ? user
                            : postAuthors[reply.userId];
                        const replyAvatarUrl = convertDriveLink(liveReplyAuthor?.avatar || reply.avatar);
                        const replyName = liveReplyAuthor?.name || reply.user || 'Anonymous';
                        const replyUsername = (liveReplyAuthor?.username || reply.username || '').toLowerCase().trim();
                        return (
                          <div key={reply.id} className="flex items-start gap-3">
                            <UserAvatar
                              src={liveReplyAuthor?.avatar || reply.avatar}
                              name={replyName}
                              username={replyUsername}
                              className="w-8 h-8 rounded-full border border-slate-200/70 dark:border-white/10"
                              textClassName="text-xs font-bold"
                            />
                            <div className={cn(
                              'flex-1 min-w-0 rounded-2xl px-4 py-2.5 border',
                              theme === 'dark' ? 'bg-slate-900/60 border-white/10' : 'bg-white border-slate-200'
                            )}>
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => replyUsername && navigate(`/u/${replyUsername}`)}
                                  className={cn(
                                    'text-xs font-black hover:underline truncate',
                                    theme === 'dark' ? 'text-white' : 'text-slate-900',
                                    !replyUsername && 'pointer-events-none'
                                  )}
                                >
                                  {replyName}
                                </button>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                                  {getRelativeTime(reply.createdAt)}
                                </span>
                              </div>
                              <p className={cn('text-sm mt-1 whitespace-pre-wrap break-words', theme === 'dark' ? 'text-slate-300' : 'text-slate-700')}>
                                {reply.text}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Reply action & inline form */}
                  {canPost && (
                    <div className={cn(
                      'px-6 py-3 border-t',
                      theme === 'dark' ? 'border-white/5' : 'border-slate-100'
                    )}>
                      {replyingToId === post.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleReply(post);
                              }
                            }}
                            placeholder={lang === 'th' ? 'เขียนข้อความตอบกลับ...' : 'Write a reply...'}
                            autoFocus
                            className={cn(
                              'flex-1 rounded-xl px-3.5 py-2 text-sm border focus:outline-none focus:border-brand-pink',
                              theme === 'dark' ? 'bg-slate-950/40 border-white/10 text-white placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                            )}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingToId(null);
                              setReplyText('');
                            }}
                            className={cn(
                              'px-3 py-2 rounded-xl text-xs font-bold border',
                              theme === 'dark' ? 'border-white/10 text-slate-300 hover:bg-white/5' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                            )}
                          >
                            {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            disabled={replying || !replyText.trim()}
                            onClick={() => handleReply(post)}
                            className="px-3.5 py-2 rounded-xl bg-brand-pink text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {replying ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                            {lang === 'th' ? 'ส่ง' : 'Send'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToId(post.id);
                            setReplyText('');
                          }}
                          className={cn(
                            'inline-flex items-center gap-1.5 text-xs font-bold transition-colors',
                            theme === 'dark' ? 'text-slate-400 hover:text-brand-pink' : 'text-slate-500 hover:text-brand-pink'
                          )}
                        >
                          <Reply size={14} />
                          {lang === 'th' ? 'ตอบกลับ' : 'Reply'}
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}
          </>
          )}
        </section>
      </div>

      <ConfirmationModal
        {...modalConfig}
        onClose={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
