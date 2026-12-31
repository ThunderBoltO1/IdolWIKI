import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, Reorder, animate } from 'framer-motion';
import { X, Heart, Edit2, Trash2, Save, Calendar, User, Ruler, Activity, Building2, Globe, Instagram, Youtube, Check, Star, Volume2, Loader2, Rocket, Lock, Plus, GripVertical, MessageSquare, Send, MapPin, Droplet, Trophy, Tag, Disc, PlayCircle, ListMusic, Users, Search, ZoomIn, ZoomOut, RotateCcw, History, ArrowLeft, Copy, Maximize, Minimize, Upload, FileText, Facebook, Pin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn, calculateZodiac, getYouTubeEmbedSrc, groupAlbumsByType, restorePageScroll } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useConfirm } from '../context/ConfirmContext';
import { convertDriveLink } from '../lib/storage';
import { collection, addDoc, query, where, onSnapshot, serverTimestamp, doc, updateDoc, arrayUnion, arrayRemove, increment, deleteDoc, getDocs, getDoc, limit, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ConfirmationModal } from './ConfirmationModal';
import { VideoPopupModal } from './VideoPopupModal';
import { IdolCard } from './IdolCard';
import { useAwards } from '../hooks/useAwards.js';
import { uploadImage, deleteImage, validateFile, compressImage } from '../lib/upload';
import { useToast } from './Toast';
import { ensureCompanyExists, findCompanyByName } from '../lib/companyUtils';
import { DateSelect, DateSelectField } from './DateSelect';

const TiktokIcon = ({ size = 24, className }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
);

const XIcon = ({ size = 24, className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="0" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
);

const defaultIdolData = {
    name: '',
    koreanName: '',
    fullEnglishName: '',
    group: '',
    groupId: '',
    subUnits: [],
    positions: [],
    company: '',
    soloCompany: '',
    nationality: '',
    debutDate: '',
    soloDebutDate: '',
    birthDate: '',
    height: '',
    bloodType: '',
    gender: 'F',
    otherNames: '',
    birthPlace: '',
    description: '',
    awards: [],
    image: '',
    gallery: [],
    instagram: '',
    facebook: '',
    tiktok: '',
    twitter: '',
    youtube: '',
    videos: [],
    likes: 0,
    albums: [],
    formerCompanies: [],
    soloFormerCompanies: [],
    status: 'Active'
};

export function IdolModal({ isOpen, mode, idol, idols = [], groups = [], onClose, onSave, onDelete, onLike, onGroupClick, onUserClick, onSearch, onIdolClick, highlightedChanges }) {
    const { isAdmin, user } = useAuth();
    const { theme } = useTheme();
    const { confirm } = useConfirm();
    const toast = useToast();
    const navigate = useNavigate();
    const [formData, setFormData] = useState(idol || {});
    const [editMode, setEditMode] = useState(mode === 'create');
    const [activeImage, setActiveImage] = useState('');
    const [imageObjectFit, setImageObjectFit] = useState('horizontal-cover');
    const [floatingHearts, setFloatingHearts] = useState([]);
    const [showSuccess, setShowSuccess] = useState(false);
    const successTimeoutRef = useRef(null);
    const scrollContainerRef = useRef(null);
    const [activeTab, setActiveTab] = useState('info');
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [visibleComments, setVisibleComments] = useState(5);
    const [loadingComments, setLoadingComments] = useState(true);
    const [replyingTo, setReplyingTo] = useState(null);
    const [replyText, setReplyText] = useState('');
    const [selectedAlbum, setSelectedAlbum] = useState(null);
    const heartIdCounter = useRef(0);
    const [newAward, setNewAward] = useState({
        year: new Date().getFullYear(),
        category: 'K-Pop & Music Awards',
        show: '',
        award: '',
        image: ''
    });
    const [similarIdols, setSimilarIdols] = useState([]);
    const [isAwardAdded, setIsAwardAdded] = useState(false);
    const [editingAwardIndex, setEditingAwardIndex] = useState(null);
    const [awardSearch, setAwardSearch] = useState('');
    const [selectedAward, setSelectedAward] = useState(null);
    const [activeVideo, setActiveVideo] = useState(null);

    const [history, setHistory] = useState([]);
    const isBackRef = useRef(false);
    const wasOpenRef = useRef(false);

    const [showHistory, setShowHistory] = useState(false);
    const [historyLogs, setHistoryLogs] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const fileInputRef = useRef(null);
    const galleryInputRef = useRef(null);

    const { awards: awardData } = useAwards();
    const [isYTCopied, setIsYTCopied] = useState(false);
    const [companies, setCompanies] = useState([]);

    useEffect(() => {
        if (!isOpen) return;
        getDocs(query(collection(db, 'companies'), orderBy('name')))
            .then(snap => setCompanies(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
            .catch(() => setCompanies([]));
    }, [isOpen]);

    const [modalConfig, setModalConfig] = useState({
        isOpen: false,
        title: '',
        message: '',
        type: 'info',
        singleButton: true,
        onConfirm: null,
        confirmText: 'OK'
    });

    const voicesRef = useRef([]);
    useEffect(() => {
        const load = () => { voicesRef.current = window.speechSynthesis?.getVoices() || []; };
        load();
        window.speechSynthesis?.addEventListener?.('voiceschanged', load);
        return () => { window.speechSynthesis?.removeEventListener?.('voiceschanged', load); };
    }, []);

    function getYouTubeVideoId(url) {
        if (!url) return null;
        let videoId = null;
        try {
            const urlObj = new URL(url);
            if (urlObj.hostname === 'www.youtube.com' && urlObj.pathname === '/watch') {
                videoId = urlObj.searchParams.get('v');
            } else if (urlObj.hostname === 'youtu.be') {
                videoId = urlObj.pathname.substring(1);
            } else if (urlObj.hostname === 'www.youtube.com' && urlObj.pathname.startsWith('/embed/')) {
                videoId = urlObj.pathname.substring('/embed/'.length);
            }
        } catch (e) {
            // Not a full URL, might be just an ID
            if (url.length === 11 && !url.includes('/') && !url.includes('.')) {
                videoId = url;
            }
        }
        return videoId;
    }

    function getYouTubeEmbedCode(url) {
        const videoId = getYouTubeVideoId(url);
        if (videoId) {
            return `<iframe width="560" height="315" src="https://www.youtube.com/embed/${videoId}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
        }
        return 'Could not generate embed code. Please provide a valid YouTube video URL or ID.';
    }

    useEffect(() => {
        if (!idol?.id) return;
        setLoadingComments(true);

        const q = query(
            collection(db, 'comments'),
            where('targetId', '==', idol.id),
            where('targetType', '==', 'idol'),
            limit(50)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedComments = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                isLiked: user ? (doc.data().likedBy || []).includes(user.uid || user.id) : false
            }));
            // Sort client-side to avoid Firestore index requirements
            fetchedComments.sort((a, b) => {
                const timeA = a.createdAt?.toMillis() || Date.now();
                const timeB = b.createdAt?.toMillis() || Date.now();
                return timeB - timeA;
            });
            setComments(fetchedComments);
            setLoadingComments(false);
        }, (error) => {
            console.error("Error fetching comments:", error);
            setLoadingComments(false);
        });
        return () => unsubscribe();
    }, [idol?.id, user]);

    useEffect(() => {
        if (!isOpen) {
            restorePageScroll();
            return;
        }

        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';

        const preventBgScroll = (e) => {
            // ถ้ามี VideoPopupModal เปิดซ้อนอยู่ ให้ VideoPopupModal จัดการเอง
            if (activeVideo) return;

            // อนุญาตให้เลื่อนได้เฉพาะ container ที่ scroll ได้จริงภายใน modal (เช่น ข้อมูลฝั่งขวา / แถบรูป / รายการเพลง)
            let el = e.target;
            while (el && el !== document.body && el !== document.documentElement) {
                const style = window.getComputedStyle(el);
                const isScrollableY = /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight;
                const isScrollableX = /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth;
                if (isScrollableY) {
                    const atTop = el.scrollTop <= 0 && e.deltaY < 0;
                    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0;
                    if (!atTop && !atBottom) return;
                }
                if (isScrollableX && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
                    return;
                }
                el = el.parentElement;
            }
            e.preventDefault();
        };

        document.addEventListener('wheel', preventBgScroll, { passive: false });
        document.addEventListener('touchmove', preventBgScroll, { passive: false });

        return () => {
            document.removeEventListener('wheel', preventBgScroll);
            document.removeEventListener('touchmove', preventBgScroll);
            restorePageScroll();
        };
    }, [isOpen, activeVideo]);

    // Lock scroll when album popup is open (prevent wheel/touch on backdrop)
    useEffect(() => {
        if (!selectedAlbum) return;
        const preventScroll = (e) => {
            if (e.target.closest('[data-album-modal]')) return;
            e.preventDefault();
        };
        document.addEventListener('wheel', preventScroll, { passive: false });
        document.addEventListener('touchmove', preventScroll, { passive: false });
        return () => {
            document.removeEventListener('wheel', preventScroll);
            document.removeEventListener('touchmove', preventScroll);
        };
    }, [selectedAlbum]);

    useEffect(() => {
        if (isOpen) {
            const justOpened = !wasOpenRef.current;
            wasOpenRef.current = true;
            const shouldReset = justOpened || (mode === 'create') || (idol && idol.id !== formData.id);

            if (shouldReset) {
                if (justOpened) {
                    // เปิด Modal ใหม่จากข้างนอก — ล้าง history เสมอ ไม่ให้มีปุ่ม BACK ค้างจากคนก่อนหน้า
                    setHistory([]);
                    isBackRef.current = false;
                } else if (idol && formData.id && idol.id !== formData.id) {
                    if (!isBackRef.current) {
                        setHistory(prev => [...prev, formData]);
                    } else {
                        isBackRef.current = false;
                    }
                } else if (!idol || (formData.id && !idol.id)) {
                    // Reset history if opening fresh or clearing
                    setHistory([]);
                }

                const initialData = mode === 'create' ? { ...defaultIdolData, ...(idol || {}) } : { ...idol };

                // Normalize formerCompanies to objects if they are strings
                if (initialData.formerCompanies && initialData.formerCompanies.length > 0) {
                    initialData.formerCompanies = initialData.formerCompanies.map(c =>
                        typeof c === 'string' ? { company: c, duration: '' } : c
                    );
                }
                if (initialData.soloFormerCompanies && initialData.soloFormerCompanies.length > 0) {
                    initialData.soloFormerCompanies = initialData.soloFormerCompanies.map(c =>
                        typeof c === 'string' ? { company: c, duration: '' } : c
                    );
                }

                setFormData(initialData);
                setEditMode(mode === 'create' || mode === 'edit');
                setActiveImage(initialData.image || defaultIdolData.image);
                setImageObjectFit('horizontal-cover');
                setActiveTab('info');
                if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollTop = 0;
                }
            }

            // Always reset these on open
            setNewAward({
                year: new Date().getFullYear(),
                category: 'K-Pop & Music Awards',
                show: '',
                award: '',
                image: ''
            });
            setAwardSearch('');
            setVisibleComments(5);
        } else {
            wasOpenRef.current = false;
            setHistory([]);
            setActiveVideo(null);
            isBackRef.current = false;
        }
    }, [isOpen, mode, idol, formData.id]);

    // โหลดข้อมูลล่าสุดจาก Firestore ตอนเปิด Modal (เฉพาะ likes, albums — ไม่ดึง image/gallery เพื่อแยกจากหน้ารายละเอียด)
    useEffect(() => {
        if (!isOpen || !idol?.id) return;
        let cancelled = false;
        getDoc(doc(db, 'idols', idol.id)).then((docSnap) => {
            if (cancelled || !docSnap.exists()) return;
            const data = docSnap.data();
            setFormData(prev => ({
                ...prev,
                likes: data.likes ?? prev.likes,
                albums: Array.isArray(data.albums) ? data.albums : (prev.albums ?? [])
                // ไม่ merge image, gallery — ให้หน้ารายละเอียดจัดการรูปแยกต่างหาก จะได้ไม่ซ้ำ
            }));
        }).catch(() => {});
        return () => { cancelled = true; };
    }, [isOpen, idol?.id]);

    useEffect(() => {
        if (!idol?.id) return;

        const unsub = onSnapshot(doc(db, 'idols', idol.id), (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                setFormData(prev => ({
                    ...prev,
                    likes: data.likes ?? prev.likes,
                    albums: Array.isArray(data.albums) ? data.albums : (prev.albums ?? [])
                    // ไม่ merge image, gallery — แยกการแสดงผลจากหน้ารายละเอียด
                }));
            }
        });

        return () => unsub();
    }, [idol?.id]);

    useEffect(() => {
        if (!idol?.id) return;

        const fetchSimilar = async () => {
            try {
                let candidates = [];
                const seenIds = new Set([idol.id]);

                // 1. Fetch by Company
                if (idol.company) {
                    const qCompany = query(
                        collection(db, 'idols'),
                        where('company', '==', idol.company),
                        limit(10)
                    );
                    const snapCompany = await getDocs(qCompany);
                    snapCompany.docs.forEach(d => {
                        if (!seenIds.has(d.id)) {
                            seenIds.add(d.id);
                            candidates.push({ ...d.data(), id: d.id });
                        }
                    });
                }

                // 2. Fetch by Position (if needed to fill up)
                if (candidates.length < 4 && idol.positions && idol.positions.length > 0) {
                    const searchPositions = idol.positions.slice(0, 10);
                    const qPos = query(
                        collection(db, 'idols'),
                        where('positions', 'array-contains-any', searchPositions),
                        limit(10)
                    );
                    const snapPos = await getDocs(qPos);
                    snapPos.docs.forEach(d => {
                        if (candidates.length < 4 && !seenIds.has(d.id)) {
                            seenIds.add(d.id);
                            candidates.push({ ...d.data(), id: d.id });
                        }
                    });
                }

                setSimilarIdols(candidates.slice(0, 4));
            } catch (err) {
                console.error("Error fetching similar idols", err);
            }
        };
        fetchSimilar();
    }, [idol?.company, idol?.id, idol?.positions]);

    useEffect(() => {
        const groupName = (formData.group || '').trim();
        if (!groupName || !groups?.length) return;
        const match = groups.find(g => (g.name || '').toLowerCase() === groupName.toLowerCase());
        if (match) {
            setFormData(prev => {
                const updates = { groupId: match.id };
                if (!prev.company && match.company) updates.company = match.company;
                return { ...prev, ...updates };
            });
        }
    }, [formData.group, groups]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'image') {
            const processedValue = value ? convertDriveLink(value) : value;
            setFormData(prev => ({ ...prev, image: processedValue }));
            setActiveImage(processedValue);
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleGalleryChange = (index, value) => {
        const finalUrl = value ? convertDriveLink(value) : value;
        const newGallery = [...(formData.gallery || [])];
        newGallery[index] = finalUrl;
        setFormData(prev => ({ ...prev, gallery: newGallery }));
    };

    const addGalleryImage = () => {
        setFormData(prev => ({ ...prev, gallery: [...(prev.gallery || []), ''] }));
    };

    const removeGalleryImage = (index) => {
        setModalConfig({
            isOpen: true,
            title: 'Delete Image',
            message: 'Are you sure you want to delete this image? This action cannot be undone.',
            type: 'danger',
            singleButton: false,
            confirmText: 'Delete',
            onConfirm: async () => {
                const urlToRemove = (formData.gallery || [])[index];
                if (urlToRemove) {
                    await deleteImage(urlToRemove);
                }
                setFormData(prev => ({ ...prev, gallery: (prev.gallery || []).filter((_, i) => i !== index) }));
            }
        });
    };

    const handleDeleteProfileImage = () => {
        setModalConfig({
            isOpen: true,
            title: 'Delete Profile Image',
            message: 'Are you sure you want to delete this image? Changes will be saved when you click Save.',
            type: 'danger',
            singleButton: false,
            confirmText: 'Delete',
            onConfirm: async () => {
                const urlToRemove = formData.image;
                if (urlToRemove && urlToRemove.includes('firebasestorage')) {
                    try {
                        await deleteImage(urlToRemove);
                    } catch (e) {
                        console.warn('Failed to delete from storage:', e);
                    }
                }
                setFormData(prev => ({ ...prev, image: '' }));
                setActiveImage(defaultIdolData.image);
            }
        });
    };

    const handlePositionsChange = (e) => {
        const val = e.target.value;
        setFormData(prev => ({ ...prev, positions: val.split(',').map(s => s.trim()) }));
    };

    const handleAddFormerCompany = () => {
        setFormData(prev => ({
            ...prev,
            formerCompanies: [...(prev.formerCompanies || []), { company: '', duration: '' }]
        }));
    };

    const handleUpdateFormerCompany = (index, field, value) => {
        setFormData(prev => {
            const updated = [...(prev.formerCompanies || [])];
            const current = updated[index];
            const item = typeof current === 'string' ? { company: current, duration: '' } : { ...current };
            item[field] = value;
            updated[index] = item;
            return { ...prev, formerCompanies: updated };
        });
    };

    const handleRemoveFormerCompany = (index) => {
        const item = (formData.formerCompanies || [])[index];
        const name = typeof item === 'object' ? item.company : item;
        confirm({
            title: 'Remove Former Company',
            message: `Remove "${name || 'this entry'}" from former companies (Group)?`,
            confirmText: 'Remove',
            onConfirm: () => setFormData(prev => ({
                ...prev,
                formerCompanies: (prev.formerCompanies || []).filter((_, i) => i !== index)
            }))
        });
    };

    const handleAddFormerCompanySolo = () => {
        setFormData(prev => ({
            ...prev,
            soloFormerCompanies: [...(prev.soloFormerCompanies || []), { company: '', duration: '' }]
        }));
    };

    const handleUpdateFormerCompanySolo = (index, field, value) => {
        setFormData(prev => {
            const updated = [...(prev.soloFormerCompanies || [])];
            const current = updated[index];
            const item = typeof current === 'string' ? { company: current, duration: '' } : { ...current };
            item[field] = value;
            updated[index] = item;
            return { ...prev, soloFormerCompanies: updated };
        });
    };

    const handleRemoveFormerCompanySolo = (index) => {
        const item = (formData.soloFormerCompanies || [])[index];
        const name = typeof item === 'object' ? item.company : item;
        confirm({
            title: 'Remove Former Company',
            message: `Remove "${name || 'this entry'}" from former companies?`,
            confirmText: 'Remove',
            onConfirm: () => setFormData(prev => ({
                ...prev,
                soloFormerCompanies: (prev.soloFormerCompanies || []).filter((_, i) => i !== index)
            }))
        });
    };

    const handleAddSubUnit = () => {
        setFormData(prev => ({
            ...prev,
            subUnits: [...(prev.subUnits || []), { group: '', groupId: '' }]
        }));
    };

    const handleUpdateSubUnit = (index, field, value) => {
        setFormData(prev => {
            const updated = [...(prev.subUnits || [])];
            const item = updated[index] || {};
            updated[index] = { ...item, [field]: value };
            if (field === 'group') {
                const slug = value.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                updated[index].groupId = slug;
            }
            return { ...prev, subUnits: updated };
        });
    };

    const handleRemoveSubUnit = (index) => {
        const item = (formData.subUnits || [])[index];
        const name = typeof item === 'object' ? item.group : item;
        confirm({
            title: 'Remove Sub-unit',
            message: `Remove "${name || 'this sub-unit'}"?`,
            confirmText: 'Remove',
            onConfirm: () => setFormData(prev => ({
                ...prev,
                subUnits: (prev.subUnits || []).filter((_, i) => i !== index)
            }))
        });
    };

    const handleAddAward = () => {
        if (!newAward.show || !newAward.award) return;

        setFormData(prev => {
            let updatedAwards;
            if (editingAwardIndex !== null) {
                updatedAwards = [...(prev.awards || [])];
                updatedAwards[editingAwardIndex] = { ...newAward };
            } else {
                updatedAwards = [...(prev.awards || []), { ...newAward }];
            }

            // Sort by year descending
            updatedAwards.sort((a, b) => {
                const yearA = typeof a === 'object' ? Number(a.year) : 0;
                const yearB = typeof b === 'object' ? Number(b.year) : 0;
                return yearB - yearA;
            });

            return { ...prev, awards: updatedAwards };
        });

        if (editingAwardIndex !== null) {
            setNewAward({
                year: new Date().getFullYear(),
                category: 'K-Pop & Music Awards',
                show: '',
                award: '',
                image: ''
            });
        } else {
            setNewAward(prev => ({ ...prev, award: '' }));
        }

        setEditingAwardIndex(null);
        setIsAwardAdded(true);
        setTimeout(() => setIsAwardAdded(false), 2000);
    };

    const handleRemoveAward = (index) => {
        confirm({
            title: 'Remove Award',
            message: 'Remove this award?',
            confirmText: 'Remove',
            onConfirm: () => {
                setFormData(prev => ({ ...prev, awards: (prev.awards || []).filter((_, i) => i !== index) }));
                if (editingAwardIndex === index) {
                    setEditingAwardIndex(null);
                    setNewAward(prev => ({ ...prev, award: '' }));
                }
            }
        });
    };

    const handleCancelEdit = () => {
        setEditingAwardIndex(null);
        setNewAward({
            year: new Date().getFullYear(),
            category: 'K-Pop & Music Awards',
            show: '',
            award: '',
            image: ''
        });
        setAwardSearch('');
    };

    const handleEditAward = (index) => {
        const awardToEdit = formData.awards[index];
        if (typeof awardToEdit === 'object') {
            setNewAward(awardToEdit);
            setEditingAwardIndex(index);
        }
    };

    const handleAlbumChange = (index, field, value) => {
        const newAlbums = [...(formData.albums || [])];
        if (!newAlbums[index]) newAlbums[index] = {};
        newAlbums[index][field] = value;
        setFormData(prev => ({ ...prev, albums: newAlbums }));
    };

    const addAlbum = () => {
        setFormData(prev => ({
            ...prev,
            albums: [...(prev.albums || []), { title: '', cover: '', date: '', youtube: '', tracks: [] }]
        }));
    };

    const removeAlbum = (index) => {
        const album = (formData.albums || [])[index];
        const title = album?.title || `Album #${index + 1}`;
        confirm({
            title: 'Remove Album',
            message: `Remove "${title}"?`,
            confirmText: 'Remove',
            onConfirm: () => {
                const newAlbums = (formData.albums || []).filter((_, i) => i !== index);
                setFormData(prev => ({ ...prev, albums: newAlbums }));
            }
        });
    };

    const handleVideoChange = (index, field, value) => {
        const newVideos = [...(formData.videos || [])];
        if (!newVideos[index]) newVideos[index] = {};
        newVideos[index][field] = value;
        setFormData(prev => ({ ...prev, videos: newVideos }));
    };

    const addVideo = () => {
        setFormData(prev => ({ ...prev, videos: [...(prev.videos || []), { title: '', url: '' }] }));
    };

    const removeVideo = (index) => {
        const video = (formData.videos || [])[index];
        const title = video?.title || `Video #${index + 1}`;
        confirm({
            title: 'Remove Video',
            message: `Remove "${title}"?`,
            confirmText: 'Remove',
            onConfirm: () => setFormData(prev => ({ ...prev, videos: (prev.videos || []).filter((_, i) => i !== index) }))
        });
    };

    const handleBack = () => {
        if (history.length > 0) {
            const prevIdol = history[history.length - 1];
            setHistory(prev => prev.slice(0, -1));
            isBackRef.current = true;
            if (onIdolClick) {
                onIdolClick(prevIdol);
            }
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // 1. Validate Size
        try {
            validateFile(file, 5);
        } catch (error) {
            toast.error(error.message);
            return;
        }

        // 2. Preview Immediately (using a temporary Object URL)
        const objectUrl = URL.createObjectURL(file);
        setActiveImage(objectUrl);
        setFormData(prev => ({ ...prev, image: objectUrl }));

        setIsUploading(true);
        setUploadProgress(0);
        try {
            // 3. Compress Image
            const compressedFile = await compressImage(file);

            // Delete old image if it exists (only for real Firebase URLs, not temporary blob URLs)
            if (formData.image && formData.image.includes('firebasestorage')) {
                await deleteImage(formData.image);
            }

            // 4. Upload Compressed File
            const url = await uploadImage(compressedFile, 'idols', (progress) => setUploadProgress(progress));

            setFormData(prev => ({ ...prev, image: url }));
            setActiveImage(url);
        } catch (error) {
            console.error("Upload failed:", error);
            toast.error("Failed to upload image");
        } finally {
            setIsUploading(false);
            setUploadProgress(0);
            if (fileInputRef.current) fileInputRef.current.value = '';
            restorePageScroll();
        }
    };

    const handleGalleryUpload = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        // Validate all files
        for (const file of files) {
            try {
                validateFile(file, 5);
            } catch (error) {
                toast.error(error.message || `Invalid file: ${file.name}`);
                return;
            }
        }

        setIsUploading(true);
        try {
            const compressedFiles = await Promise.all(files.map(file => compressImage(file)));
            const uploadPromises = compressedFiles.map(file => uploadImage(file, 'idols/gallery'));
            const urls = await Promise.all(uploadPromises);
            setFormData(prev => ({ ...prev, gallery: [...(prev.gallery || []), ...urls] }));
        } catch (error) {
            console.error("Gallery upload error", error);
            toast.error("Failed to upload gallery images");
        } finally {
            setIsUploading(false);
            if (galleryInputRef.current) galleryInputRef.current.value = '';
            restorePageScroll();
        }
    };

    const handleDiscard = () => {
        const doDiscard = () => {
            setFormData(idol);
            setEditMode(false);
            setActiveImage(idol.image);
        };
        if (JSON.stringify(formData) !== JSON.stringify(idol)) {
            confirm({
                title: 'Discard Changes',
                message: 'Discard unsaved changes?',
                confirmText: 'Discard',
                onConfirm: doDiscard
            });
        } else {
            doDiscard();
        }
    };

    const handleFetchHistory = async () => {
        setShowHistory(true);
        setLoadingHistory(true);
        try {
            const q = query(
                collection(db, 'auditLogs'),
                where('targetId', '==', idol.id),
                orderBy('createdAt', 'desc'),
                limit(20)
            );
            const snapshot = await getDocs(q);
            setHistoryLogs(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (err) {
            console.error("Failed to fetch history", err);
            // Fallback if index is missing or collection doesn't exist
            setHistoryLogs([]);
        } finally {
            setLoadingHistory(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loadingHistory) return;
        setLoadingHistory(true);

        const updatedData = { ...formData };
        const norm = (v) => (v === '__other__' ? '' : v);
        updatedData.company = norm(updatedData.company);
        updatedData.soloCompany = norm(updatedData.soloCompany);
        (updatedData.formerCompanies || []).forEach((c, i) => {
            const name = typeof c === 'string' ? c : c.company;
            if (typeof c === 'string') updatedData.formerCompanies[i] = norm(name);
            else updatedData.formerCompanies[i] = { ...c, company: norm(name) };
        });
        (updatedData.soloFormerCompanies || []).forEach((c, i) => {
            const name = typeof c === 'string' ? c : c.company;
            if (typeof c === 'string') updatedData.soloFormerCompanies[i] = norm(name);
            else updatedData.soloFormerCompanies[i] = { ...c, company: norm(name) };
        });
        try {
            await ensureCompanyExists(updatedData.company);
            await ensureCompanyExists(updatedData.soloCompany);
            for (const c of updatedData.formerCompanies || []) {
                const name = typeof c === 'string' ? c : c.company;
                if (name) await ensureCompanyExists(name);
            }
            for (const c of updatedData.soloFormerCompanies || []) {
                const name = typeof c === 'string' ? c : c.company;
                if (name) await ensureCompanyExists(name);
            }
            const resolveCanonical = async (name) => {
                if (!name) return name;
                const doc = await findCompanyByName(name);
                return doc ? doc.data().name : name;
            };
            updatedData.company = await resolveCanonical(updatedData.company);
            updatedData.soloCompany = await resolveCanonical(updatedData.soloCompany);
            for (let i = 0; i < (updatedData.formerCompanies || []).length; i++) {
                const c = updatedData.formerCompanies[i];
                const name = typeof c === 'string' ? c : c.company;
                const canonical = await resolveCanonical(name);
                if (typeof c === 'string') updatedData.formerCompanies[i] = canonical;
                else updatedData.formerCompanies[i] = { ...c, company: canonical };
            }
            for (let i = 0; i < (updatedData.soloFormerCompanies || []).length; i++) {
                const c = updatedData.soloFormerCompanies[i];
                const name = typeof c === 'string' ? c : c.company;
                const canonical = await resolveCanonical(name);
                if (typeof c === 'string') updatedData.soloFormerCompanies[i] = canonical;
                else updatedData.soloFormerCompanies[i] = { ...c, company: canonical };
            }
        } catch (err) {
            console.warn('ensureCompanyExists / resolveCanonical:', err);
        }
        onSave(updatedData);

        // Update local state to reflect saved data immediately
        setFormData(updatedData);
        setActiveImage(updatedData.image);

        setEditMode(false);
        setLoadingHistory(false);

        // Show toast notification
        toast.success(`Idol "${updatedData.name}" ${mode === 'create' ? 'created' : 'updated'} successfully!`);

        if (successTimeoutRef.current) {
            clearTimeout(successTimeoutRef.current);
        }
        setShowSuccess(true);
        successTimeoutRef.current = setTimeout(() => {
            setShowSuccess(false);
            successTimeoutRef.current = null;
        }, 3000);
    };

    const handleCloseSuccess = () => {
        if (successTimeoutRef.current) {
            clearTimeout(successTimeoutRef.current);
        }
        setShowSuccess(false);
    };

    const handleSpeak = (text, lang = 'ko-KR') => {
        if (!text) return;
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = 0.9;
        const voices = (window.speechSynthesis.getVoices() || []).length ? window.speechSynthesis.getVoices() : voicesRef.current;
        const langPrefix = lang.split('-')[0];
        const female = voices.find(v => {
            const match = v.lang.startsWith(langPrefix) || v.lang.startsWith(lang);
            const name = (v.name || '').toLowerCase();
            return match && (name.includes('female') || name.includes('woman') || name.includes('여성') || name.includes('หญิง') || name.includes('jiyeon') || name.includes('sora') || name.includes('yuna') || name.includes('pattara'));
        });
        const anyForLang = voices.find(v => v.lang.startsWith(langPrefix) || v.lang.startsWith(lang));
        utterance.voice = female || anyForLang || null;
        window.speechSynthesis.speak(utterance);
    };

    const createMentions = async (text, commentId) => {
        const mentionRegex = /@([a-zA-Z0-9_]+)/g;
        const mentions = [...text.matchAll(mentionRegex)].map(match => match[1]);
        const uniqueMentions = [...new Set(mentions)];

        if (uniqueMentions.length === 0) return;

        try {
            await Promise.all(uniqueMentions.map(async (username) => {
                const q = query(collection(db, 'users'), where('username', '==', username));
                const snapshot = await getDocs(q);

                if (!snapshot.empty) {
                    const recipientDoc = snapshot.docs[0];
                    if (recipientDoc.id !== (user.uid || user.id)) {
                        await addDoc(collection(db, 'notifications'), {
                            recipientId: recipientDoc.id,
                            senderId: user.uid || user.id,
                            senderName: user.name || 'Anonymous',
                            senderAvatar: user.avatar || '',
                            type: 'mention',
                            targetId: idol.id,
                            targetType: 'idol',
                            targetName: idol.name,
                            commentId: commentId,
                            text: text,
                            createdAt: serverTimestamp(),
                            read: false
                        });
                    }
                }
            }));
        } catch (error) {
            console.error("Error creating notifications:", error);
        }
    };

    const handlePostComment = async () => {
        if (!newComment.trim() || !user) return;
        try {
            const docRef = await addDoc(collection(db, 'comments'), {
                text: newComment,
                userId: user.uid || user.id,
                user: user.name || 'Anonymous',
                username: (user.username || '').toLowerCase().trim(),
                avatar: user.avatar || '',
                targetId: idol.id,
                targetType: 'idol',
                createdAt: serverTimestamp(),
                likes: 0,
                likedBy: []
            });
            await createMentions(newComment, docRef.id);
            setNewComment('');
        } catch (error) {
            console.error("Error posting comment:", error);
        }
    };

    const handlePostReply = async (parentId) => {
        if (!replyText.trim() || !user) return;
        try {
            const docRef = await addDoc(collection(db, 'comments'), {
                text: replyText,
                userId: user.uid || user.id,
                user: user.name || 'Anonymous',
                username: (user.username || '').toLowerCase().trim(),
                avatar: user.avatar || '',
                targetId: idol.id,
                targetType: 'idol',
                parentId: parentId,
                createdAt: serverTimestamp(),
                likes: 0,
                likedBy: []
            });
            await createMentions(replyText, docRef.id);
            setReplyText('');
            setReplyingTo(null);
        } catch (error) {
            console.error("Error posting reply:", error);
        }
    };

    const handleLikeComment = async (commentId) => {
        if (!user) {
            setModalConfig({
                isOpen: true,
                title: 'Login Required',
                message: 'Please login to like comments!',
                type: 'info'
            });
            return;
        }
        const comment = comments.find(c => c.id === commentId);
        if (!comment) return;

        const commentRef = doc(db, 'comments', commentId);
        try {
            if (comment.isLiked) {
                await updateDoc(commentRef, { likes: increment(-1), likedBy: arrayRemove(user.uid || user.id) });
            } else {
                await updateDoc(commentRef, { likes: increment(1), likedBy: arrayUnion(user.uid || user.id) });
            }
        } catch (error) {
            console.error("Error liking comment:", error);
        }
    };

    const handleSendLove = async () => {
        if (!user || !idol?.id) return;
        try {
            const idolRef = doc(db, 'idols', idol.id);
            await updateDoc(idolRef, {
                likes: increment(1)
            });
        } catch (error) {
            console.error("Error sending love:", error);
        }
    };

    const handleDeleteComment = (commentId) => {
        setModalConfig({
            isOpen: true,
            title: 'Delete Comment',
            message: 'Are you sure you want to delete this comment?',
            type: 'danger',
            singleButton: false,
            confirmText: 'Delete',
            onConfirm: () => executeDeleteComment(commentId)
        });
    };

    const executeDeleteComment = async (commentId) => {
        try {
            await deleteDoc(doc(db, 'comments', commentId));
        } catch (error) {
            console.error("Error deleting comment:", error);
        }
    };

    const handleMentionClick = (mention) => {
        const u = mention.substring(1).toLowerCase().trim();
        if (!u) return;
        navigate(`/u/${u}`);
        if (onUserClick) onUserClick(u);
    };

    const groupedAwards = useMemo(() => {
        const awards = formData.awards || [];
        const groups = {};
        const legacy = [];

        awards.forEach(award => {
            if (typeof award === 'object' && award.year) {
                const y = award.year;
                if (!groups[y]) groups[y] = [];
                groups[y].push(award);
            } else {
                legacy.push(award);
            }
        });

        const sortedYears = Object.keys(groups).sort((a, b) => b - a);
        return { sortedYears, groups, legacy };
    }, [formData.awards]);

    if (!isOpen) return null;

    const allImages = [formData.image, ...(formData.gallery || [])].filter(Boolean);

    // Filter root comments and replies
    const rootComments = comments.filter(c => !c.parentId);
    const getReplies = (parentId) => comments.filter(c => c.parentId === parentId).sort((a, b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0));

    return createPortal(
        <AnimatePresence>
            <div className="fixed inset-0 z-[90] flex items-center justify-center md:p-2 overflow-hidden">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className={cn(
                        "absolute inset-0 backdrop-blur-md touch-none",
                        theme === 'dark' ? "bg-slate-950/80" : "bg-slate-900/40"
                    )}
                />

                <AnimatePresence>
                    {showSuccess && (
                        <motion.div
                            initial={{ opacity: 0, x: 100, scale: 0.9 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 100, scale: 0.9 }}
                            className="fixed top-4 right-4 md:top-8 md:right-8 z-[110] bg-emerald-500 text-white pl-4 md:pl-6 pr-2 md:pr-3 py-2 md:py-3 rounded-2xl shadow-[0_20px_50px_-12px_rgba(16,185,129,0.5)] flex items-center justify-between gap-3 md:gap-4 font-black uppercase text-xs tracking-widest border border-white/20 backdrop-blur-xl max-w-[calc(100vw-2rem)]"
                        >
                            <div className="flex items-center gap-2 md:gap-3">
                                <div className="p-1.5 bg-white/20 rounded-full shrink-0">
                                    <Check size={14} strokeWidth={4} />
                                </div>
                                <span className="truncate">Saved successfully</span>
                            </div>
                            <button onClick={handleCloseSuccess} className="p-1.5 -mr-1 rounded-full hover:bg-white/20 transition-colors active:scale-90 shrink-0">
                                <X size={16} strokeWidth={3} />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>

                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className={cn(
                        // Mobile: Full-screen
                        "fixed inset-0 md:relative md:inset-auto",
                        "w-full md:max-w-5xl",
                        "h-full md:h-[90vh]",
                        "rounded-none md:rounded-[40px]",
                        "shadow-2xl border-0 md:border",
                        "overflow-hidden flex flex-col md:flex-row",
                        "transition-colors duration-500",
                        theme === 'dark' ? "bg-slate-900 md:border-white/10" : "bg-white md:border-slate-200"
                    )}
                >
                    {/* Close Button */}
                    <button
                        onClick={onClose}
                        className={cn(
                            "absolute top-4 right-4 md:top-6 md:right-6 z-20 p-2 md:p-2.5 rounded-full transition-all duration-300 active:scale-90 shadow-lg",
                            theme === 'dark' ? "bg-black/40 hover:bg-black/60 text-white" : "bg-white/80 hover:bg-white text-slate-800"
                        )}
                        aria-label="Close modal"
                    >
                        <X size={18} className="md:w-5 md:h-5" />
                    </button>

                    <AnimatePresence mode="wait">
                        <motion.div
                            key={formData.id || 'new'}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="flex flex-col md:flex-row w-full h-full"
                        >
                            {/* Left Column: Image & Gallery */}
                            <div className={cn(
                                "w-full md:w-5/12 h-[30vh] min-h-[200px] md:h-auto relative flex flex-col overflow-hidden",
                                theme === 'dark' ? "bg-slate-800" : "bg-slate-100"
                            )}>
                                <div className="relative flex-1 overflow-hidden">
                                    {activeImage ? (
                                        <>
                                            <AnimatePresence mode="wait">
                                                <motion.div
                                                    key={activeImage}
                                                    initial={{ opacity: 0 }}
                                                    animate={{ opacity: 1 }}
                                                    exit={{ opacity: 0 }}
                                                    className="absolute inset-0"
                                                >
                                                    <img
                                                        src={convertDriveLink(activeImage) || null}
                                                        alt={formData.name || 'Idol photo'}
                                                        className="w-full h-full"
                                                        style={(() => {
                                                            const pos = formData.imagePosition || { x: 50, y: 50 };
                                                            const x = pos?.x ?? 50;
                                                            const y = pos?.y ?? 50;
                                                            const scale = formData.imageScale ?? 1;
                                                            const fit = formData.imageFit ?? 'cover';
                                                            const s = { objectFit: fit };
                                                            s.objectPosition = `${x}% ${y}%`;
                                                            if (scale !== 1) { s.transform = `scale(${scale})`; s.transformOrigin = `${x}% ${y}%`; }
                                                            return s;
                                                        })()}
                                                        onError={() => setActiveImage('')}
                                                    />
                                                </motion.div>
                                            </AnimatePresence>
                                            <div className={cn(
                                                "absolute inset-0 bg-gradient-to-t via-transparent to-transparent opacity-80",
                                                theme === 'dark' ? "from-slate-900" : "from-black/60"
                                            )} />
                                        </>
                                    ) : (
                                        <div
                                            onClick={() => editMode && fileInputRef.current?.click()}
                                            className={cn(
                                                "absolute inset-0 flex flex-col items-center justify-center p-6 text-center transition-colors",
                                                editMode && "cursor-pointer group/upload",
                                                theme === 'dark'
                                                    ? "bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950"
                                                    : "bg-gradient-to-br from-slate-50 via-pink-50/40 to-purple-50/50"
                                            )}
                                        >
                                            <div className={cn(
                                                "w-20 h-20 rounded-3xl flex items-center justify-center border-2 border-dashed mb-4 transition-transform",
                                                editMode && "group-hover/upload:scale-105 group-hover/upload:border-brand-pink",
                                                theme === 'dark'
                                                    ? "bg-slate-800/80 border-white/15 text-slate-400"
                                                    : "bg-white border-slate-300 text-slate-400 shadow-sm"
                                            )}>
                                                {editMode ? <Upload size={32} className="group-hover/upload:text-brand-pink transition-colors" /> : <User size={36} />}
                                            </div>
                                            <p className={cn("text-sm font-black tracking-tight", theme === 'dark' ? "text-slate-200" : "text-slate-700")}>
                                                {editMode ? 'Add Idol Photo' : 'No Photo'}
                                            </p>
                                            {editMode && (
                                                <p className={cn("text-xs mt-1 max-w-[220px]", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                                                    Click to upload an image or paste a URL on the right
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {editMode && formData.image && (
                                        <div className="absolute bottom-0 left-0 right-0 z-20 p-3 bg-black/40 backdrop-blur-sm border-t border-white/10">
                                            <div className="flex items-center gap-1.5 mb-1.5">
                                                <Pin size={12} className="text-brand-pink shrink-0" />
                                                <span className="text-[10px] font-bold text-white uppercase tracking-wider">Adjust position</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <span className="text-[9px] text-white/70 block">X {formData.imagePosition?.x ?? 50}%</span>
                                                    <input type="range" min="0" max="100" value={formData.imagePosition?.x ?? 50} onChange={e => setFormData(prev => ({ ...prev, imagePosition: { x: Number(e.target.value), y: prev.imagePosition?.y ?? 50 } }))} className="w-full h-1 accent-brand-pink" />
                                                </div>
                                                <div>
                                                    <span className="text-[9px] text-white/70 block">Y {formData.imagePosition?.y ?? 50}%</span>
                                                    <input type="range" min="0" max="100" value={formData.imagePosition?.y ?? 50} onChange={e => setFormData(prev => ({ ...prev, imagePosition: { x: prev.imagePosition?.x ?? 50, y: Number(e.target.value) } }))} className="w-full h-1 accent-brand-pink" />
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                                <span className="text-[9px] text-white/70">Fit:</span>
                                                <button type="button" onClick={() => setFormData(prev => ({ ...prev, imageFit: 'cover' }))} className={cn("px-1.5 py-0.5 rounded text-[9px] font-bold", (formData.imageFit ?? 'cover') === 'cover' ? "bg-brand-pink text-white" : "bg-white/20 text-white/80")}>Cover</button>
                                                <button type="button" onClick={() => setFormData(prev => ({ ...prev, imageFit: 'contain' }))} className={cn("px-1.5 py-0.5 rounded text-[9px] font-bold", formData.imageFit === 'contain' ? "bg-brand-pink text-white" : "bg-white/20 text-white/80")}>Contain</button>
                                                <span className="text-[9px] text-white/70 ml-1">Scale:</span>
                                                <input type="range" min="25" max="200" value={(formData.imageScale ?? 1) * 100} onChange={e => setFormData(prev => ({ ...prev, imageScale: Number(e.target.value) / 100 }))} className="w-16 h-1 accent-brand-pink" />
                                                <button type="button" onClick={() => setFormData(prev => ({ ...prev, imagePosition: { x: 50, y: 50 } }))} className="text-[9px] text-white/60 hover:text-white">Reset</button>
                                            </div>
                                        </div>
                                    )}

                                    {!editMode && (
                                        <div className="absolute bottom-6 left-6 right-6 flex justify-between items-end z-10">
                                            <div className="relative">
                                                <AnimatePresence>
                                                    {floatingHearts.map(heart => (
                                                        <motion.div
                                                            key={heart.id}
                                                            initial={{ opacity: 1, y: 0, x: "-50%", scale: 0.5, rotate: 0 }}
                                                            animate={{
                                                                opacity: 0,
                                                                y: heart.y || -150,
                                                                x: `calc(-50% + ${heart.x || 0}px)`,
                                                                scale: heart.scale || 1.5,
                                                                rotate: heart.rotate || 0
                                                            }}
                                                            exit={{ opacity: 0 }}
                                                            transition={{ duration: 2.5, ease: "easeOut" }}
                                                            className="absolute top-0 left-1/2 pointer-events-none"
                                                        >
                                                            <Heart className="w-6 h-6 fill-brand-pink text-brand-pink" />
                                                        </motion.div>
                                                    ))}
                                                </AnimatePresence>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (user) {
                                                            handleSendLove();
                                                            const burstCount = 8 + Math.floor(Math.random() * 5);
                                                            const newHearts = Array.from({ length: burstCount }).map((_, i) => {
                                                                heartIdCounter.current += 1;
                                                                return {
                                                                    id: `heart-${Date.now()}-${heartIdCounter.current}`,
                                                                    x: (Math.random() - 0.5) * 100,
                                                                    y: -100 - Math.random() * 100,
                                                                    scale: 0.5 + Math.random() * 1,
                                                                    rotate: (Math.random() - 0.5) * 60
                                                                };
                                                            });
                                                            setFloatingHearts(prev => [...prev, ...newHearts]);
                                                            setTimeout(() => setFloatingHearts(prev => prev.filter(h => !newHearts.find(nh => nh.id === h.id))), 2500);
                                                        } else {
                                                            setModalConfig({
                                                                isOpen: true,
                                                                title: 'Login Required',
                                                                message: 'Please login to like idols!',
                                                                type: 'info'
                                                            });
                                                        }
                                                    }}
                                                    className={cn(
                                                        "relative z-10 p-4 rounded-3xl backdrop-blur-xl transition-all duration-500 group shadow-2xl border",
                                                        user ? "hover:scale-110 active:scale-90" : "opacity-50 cursor-not-allowed",
                                                        "bg-white/10 text-white border-white/20 hover:bg-white/20 hover:border-brand-pink/50"
                                                    )}
                                                >
                                                    <Heart className="w-7 h-7 transition-all group-hover:text-brand-pink group-active:scale-125" />
                                                </button>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[10px] text-white/60 uppercase font-black tracking-widest mb-1">Fan Love</p>
                                                <p className="text-2xl font-black text-white drop-shadow-lg"><CountUp value={formData.likes || 0} /></p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Thumbnail Gallery */}
                                {!editMode && allImages.length > 1 && (
                                    <div className={cn(
                                        "p-5 flex gap-3 overflow-x-auto custom-scrollbar transition-colors duration-500",
                                        theme === 'dark' ? "bg-slate-950/60 backdrop-blur-xl border-t border-white/5" : "bg-white/40 backdrop-blur-md border-t border-slate-200"
                                    )}>
                                        {allImages.map((img, idx) => (
                                            <button
                                                key={idx}
                                                onClick={() => setActiveImage(img)}
                                                className={cn(
                                                    "w-20 h-20 rounded-2xl overflow-hidden flex-shrink-0 border-2 transition-all duration-500 shadow-md",
                                                    activeImage === img
                                                        ? "border-brand-pink scale-90 rotate-2 shadow-brand-pink/30"
                                                        : "border-transparent opacity-50 hover:opacity-100 hover:scale-105"
                                                )}
                                            >
                                                <img src={convertDriveLink(img)} className="w-full h-full object-cover" alt={`Gallery ${idx}`} />
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Right Column: Details or Form — เมื่อโฟกัสที่ input (เช่นวางลิงก์รูป) ให้ wheel เลื่อนพื้นที่นี้ได้ */}
                            <div
                                ref={scrollContainerRef}
                                className="w-full md:w-7/12 p-6 md:p-10 overflow-y-auto custom-scrollbar flex flex-col overscroll-contain"
                                onWheel={(e) => {
                                    const el = scrollContainerRef.current;
                                    const target = e.target;
                                    if (!el || !target?.closest?.('input, textarea, select')) return;
                                    const canScrollUp = el.scrollTop > 0 && e.deltaY < 0;
                                    const canScrollDown = el.scrollTop < el.scrollHeight - el.clientHeight - 1 && e.deltaY > 0;
                                    if (canScrollUp || canScrollDown) {
                                        el.scrollTop += e.deltaY;
                                        e.preventDefault();
                                    }
                                }}
                            >
                                <div className="flex justify-between items-start mb-10">
                                    <div className="flex-1 mr-4">
                                        {editMode ? (
                                            <div className="space-y-4">
                                                <input
                                                    name="name"
                                                    value={formData.name || ''}
                                                    onChange={handleChange}
                                                    className={cn(
                                                        "bg-transparent text-3xl md:text-5xl font-black border-b-2 focus:outline-none w-full transition-colors",
                                                        theme === 'dark' ? "text-white border-white/10 focus:border-brand-pink" : "text-slate-900 border-slate-200 focus:border-brand-pink"
                                                    )}
                                                    placeholder="Stage Name"
                                                />
                                                <div className="space-y-3">
                                                    <input
                                                        name="group"
                                                        value={formData.group || ''}
                                                        onChange={handleChange}
                                                        className={cn(
                                                            "bg-transparent text-lg font-black tracking-widest uppercase border-b w-full focus:outline-none",
                                                            theme === 'dark' ? "text-brand-pink border-white/5" : "text-brand-pink border-slate-100"
                                                        )}
                                                        placeholder="Group Name"
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                <div className="flex items-center gap-3">
                                                    <h2 className={cn("text-3xl md:text-5xl font-black tracking-tight drop-shadow-sm", theme === 'dark' ? "text-white" : "text-slate-900")}>
                                                        {formData.name}
                                                    </h2>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (!user) {
                                                                setModalConfig({
                                                                    isOpen: true,
                                                                    title: 'Login Required',
                                                                    message: 'Please login to manage favorites!',
                                                                    type: 'info'
                                                                });
                                                                return;
                                                            }
                                                            onLike(idol.id);
                                                        }}
                                                        className="hover:scale-110 transition-transform focus:outline-none active:scale-90"
                                                        title={formData.isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                                                    >
                                                        <motion.div
                                                            initial={false}
                                                            animate={{ rotate: formData.isFavorite ? 360 : 0 }}
                                                            transition={{ type: "spring", stiffness: 260, damping: 20 }}
                                                        >
                                                            <Star className={cn("transition-colors", formData.isFavorite ? "text-yellow-400 fill-yellow-400" : "text-slate-300 hover:text-yellow-400")} size={24} />
                                                        </motion.div>
                                                    </button>
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        if (formData.groupId) {
                                                            onGroupClick(formData.groupId);
                                                            onClose();
                                                        }
                                                    }}
                                                    className={cn(
                                                        "text-lg md:text-xl font-black tracking-[0.2em] uppercase transition-all flex items-center gap-2 group",
                                                        formData.groupId ? "text-brand-pink hover:text-brand-pink/80 cursor-pointer" : "text-slate-400"
                                                    )}
                                                >
                                                    <Building2 size={18} className="transition-transform group-hover:-translate-y-0.5" />
                                                    {formData.group || 'Soloist'}
                                                    {formData.groupId && <Activity size={16} className="opacity-0 group-hover:opacity-100 transition-opacity" />}
                                                </button>

                                                {!editMode && idol?.id && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            navigate(`/idol/${idol.id}`);
                                                            onClose();
                                                        }}
                                                        className={cn(
                                                            "mt-4 inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-black uppercase text-xs tracking-[0.2em] transition-all active:scale-95 shadow-lg",
                                                            theme === 'dark'
                                                                ? "bg-white text-slate-900 hover:bg-slate-200"
                                                                : "bg-slate-900 text-white hover:bg-slate-800"
                                                        )}
                                                    >
                                                        <Rocket size={16} />
                                                        <span>View more</span>
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {!editMode && (isAdmin || user) && (
                                        <div className="flex gap-3 mt-2">
                                            {isAdmin && (
                                                <button
                                                    onClick={handleFetchHistory}
                                                    className={cn(
                                                        "p-3 rounded-2xl transition-all duration-300 shadow-sm active:scale-90",
                                                        theme === 'dark' ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                    )}
                                                    title="View Edit History"
                                                >
                                                    <History size={20} />
                                                </button>
                                            )}
                                            <button
                                                onClick={() => setEditMode(true)}
                                                className={cn(
                                                    "p-3 rounded-2xl transition-all duration-300 shadow-sm active:scale-90",
                                                    theme === 'dark' ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                )}
                                                title={isAdmin ? "Edit Idol" : "Suggest Edit"}
                                            >
                                                {isAdmin ? <Edit2 size={20} /> : <FileText size={20} />}
                                            </button>
                                            {isAdmin && (
                                                <button
                                                    onClick={() => { onDelete(idol.id); onClose(); }}
                                                    className={cn(
                                                        "p-3 rounded-2xl transition-all duration-300 shadow-sm active:scale-90",
                                                        theme === 'dark' ? "bg-slate-800 text-red-400 hover:bg-red-900/40" : "bg-red-50 text-red-500 hover:bg-red-100"
                                                    )}
                                                >
                                                    <Trash2 size={20} />
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Tabs (Only in View Mode) */}
                                {!editMode && (
                                    <div className={cn(
                                        "flex items-center flex-wrap gap-x-6 gap-y-2 mb-8 border-b",
                                        theme === 'dark' ? "border-white/10" : "border-slate-100"
                                    )}>
                                        {['info', 'discography', 'comments'].map((tab) => (
                                            <button
                                                key={tab}
                                                onClick={() => setActiveTab(tab)}
                                                className={cn(
                                                    "pb-4 text-xs font-black uppercase tracking-[0.2em] transition-all relative",
                                                    activeTab === tab
                                                        ? (theme === 'dark' ? "text-white" : "text-slate-900")
                                                        : "text-slate-400 hover:text-slate-500"
                                                )}
                                            >
                                                {tab === 'info' ? 'Artist Info' : tab === 'discography' ? 'Discography' : (
                                                    <span>
                                                        Fan Comments
                                                        <span className="ml-1.5 opacity-50">({comments.length})</span>
                                                    </span>
                                                )}
                                                {activeTab === tab && (
                                                    <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-pink" />
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                <form onSubmit={handleSubmit} className="space-y-10 flex-1">
                                    {/* Info Tab Content */}
                                    {(editMode || activeTab === 'info') && (
                                        <div className="space-y-8">
                                            {editMode ? (
                                                <div className="space-y-8">
                                                    {/* Section 1: Basic Info */} 
                                                    <div className="space-y-4">
                                                        <h3 className={cn("text-sm font-black uppercase tracking-widest border-b pb-2", theme === 'dark' ? "text-slate-400 border-white/10" : "text-slate-500 border-slate-200")}>Basic Information</h3>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                                            <DetailItem icon={User} label="Stage Name" value={formData.name} editMode={editMode} name="name" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.name} />
                                                            <DetailItem icon={User} label="Full Name" value={formData.fullEnglishName} editMode={editMode} name="fullEnglishName" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.fullEnglishName} />
                                                            <DetailItem
                                                                icon={Globe}
                                                                label="Korean Name"
                                                                value={formData.koreanName}
                                                                editMode={editMode}
                                                                name="koreanName"
                                                                onChange={handleChange}
                                                                theme={theme}
                                                                onAction={() => handleSpeak(formData.koreanName, 'ko-KR')}
                                                                highlighted={highlightedChanges?.koreanName}
                                                            />
                                                            <DetailItem
                                                                icon={Globe}
                                                                label="Thai Name"
                                                                value={formData.thaiName}
                                                                editMode={editMode}
                                                                name="thaiName"
                                                                onChange={handleChange}
                                                                theme={theme}
                                                                onAction={() => handleSpeak(formData.thaiName, 'th-TH')}
                                                                highlighted={highlightedChanges?.thaiName}
                                                            />
                                                            <DetailItem icon={Tag} label="Other Name(s)" value={formData.otherNames} editMode={editMode} name="otherNames" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.otherNames} hideWhenEmpty />
                                                            {!editMode && (
                                                                <DetailItem
                                                                    icon={Users}
                                                                    label="Group"
                                                                    value={formData.group}
                                                                    theme={theme}
                                                                    onClick={(formData.groupId && onGroupClick) ? () => {
                                                                        onGroupClick(formData.groupId);
                                                                        onClose();
                                                                    } : undefined}
                                                                    highlighted={highlightedChanges?.group}
                                                                />
                                                            )}
                                                            <DetailItem icon={Globe} label="Nationality" value={formData.nationality} editMode={editMode} name="nationality" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.nationality} hideWhenEmpty />
                                                            <DetailItem icon={MapPin} label="Birth Place" value={formData.birthPlace} editMode={editMode} name="birthPlace" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.birthPlace} hideWhenEmpty />
                                                            <DateSelectField icon={Calendar} label="Birth Date" value={formData.birthDate} editMode={editMode} onChange={val => handleChange({ target: { name: 'birthDate', value: val } })} theme={theme} highlighted={highlightedChanges?.birthDate} />
                                                        </div>
                                                    </div>

                                                    {/* Section 2: Physical Stats */}
                                                    <div className="space-y-4">
                                                        <h3 className={cn("text-sm font-black uppercase tracking-widest border-b pb-2", theme === 'dark' ? "text-slate-400 border-white/10" : "text-slate-500 border-slate-200")}>Physical Stats</h3>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                                            <DetailItem icon={Ruler} label="Height" value={formData.height} editMode={editMode} name="height" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.height} hideWhenEmpty />
                                                            <DetailItem icon={Droplet} label="Blood Type" value={formData.bloodType} editMode={editMode} name="bloodType" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.bloodType} hideWhenEmpty />
                                                        </div>
                                                    </div>

                                                    {/* Section 3: Career — UX: Status full width, then Group | Solo columns */}
                                                    <div className="space-y-4">
                                                        <h3 className={cn("text-sm font-black uppercase tracking-widest border-b pb-2", theme === 'dark' ? "text-slate-400 border-white/10" : "text-slate-500 border-slate-200")}>Career</h3>
                                                        <div className="space-y-5">
                                                            {/* Status + Departure: full width */}
                                                            <div className="space-y-2">
                                                                <label className="text-[10px] text-slate-500 uppercase font-black tracking-[0.2em] ml-2 flex items-center gap-2">
                                                                    <Activity size={12} className="text-brand-pink" /> Status
                                                                </label>
                                                                {editMode ? (
                                                                    <div className={cn(
                                                                        "relative rounded-2xl overflow-hidden border-2 transition-all p-1 max-w-xs",
                                                                        theme === 'dark' ? "bg-slate-900/50 border-white/5" : "bg-white border-slate-100"
                                                                    )}>
                                                                        <select
                                                                            name="status"
                                                                            value={formData.status || 'Active'}
                                                                            onChange={handleChange}
                                                                            className={cn(
                                                                                "w-full bg-transparent p-3 outline-none text-sm font-bold appearance-none cursor-pointer",
                                                                                theme === 'dark' ? "text-white" : "text-slate-900"
                                                                            )}
                                                                        >
                                                                            <option value="Active" className={theme === 'dark' ? 'bg-slate-800' : ''}>Active</option>
                                                                            <option value="Inactive" className={theme === 'dark' ? 'bg-slate-800' : ''}>Inactive</option>
                                                                        </select>
                                                                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div className={cn(
                                                                        "p-4 rounded-2xl flex items-center gap-3 border transition-all duration-500 w-fit",
                                                                        ['inactive', 'former'].includes(formData.status?.toLowerCase())
                                                                            ? (theme === 'dark' ? "bg-amber-500/10 border-amber-500/20 shadow-[0_0_20px_rgba(251,191,36,0.1)]" : "bg-amber-50 border-amber-200")
                                                                            : (theme === 'dark' ? "bg-emerald-500/10 border-emerald-500/20" : "bg-emerald-50 border-emerald-100")
                                                                    )}>
                                                                        <div className="relative flex h-2 w-2">
                                                                            <span className={cn(
                                                                                "animate-ping absolute inline-flex h-full w-full rounded-full opacity-75",
                                                                                ['inactive', 'former'].includes(formData.status?.toLowerCase()) ? "bg-amber-400" : "bg-emerald-400"
                                                                            )}></span>
                                                                            <span className={cn(
                                                                                "relative inline-flex rounded-full h-2 w-2",
                                                                                ['inactive', 'former'].includes(formData.status?.toLowerCase()) ? "bg-amber-500" : "bg-emerald-500"
                                                                            )}></span>
                                                                        </div>
                                                                        <span className={cn(
                                                                            "text-xs font-black uppercase tracking-widest",
                                                                            ['inactive', 'former'].includes(formData.status?.toLowerCase())
                                                                                ? (theme === 'dark' ? "text-amber-200" : "text-amber-700")
                                                                                : (theme === 'dark' ? "text-emerald-400" : "text-emerald-600")
                                                                        )}>
                                                                            {formData.status || 'Active'}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                                {editMode && (formData.status?.toLowerCase() === 'inactive' || formData.status?.toLowerCase() === 'former') && (
                                                                    <div className="mt-2 pl-4 border-l-2 border-amber-500/30">
                                                                        <DateSelectField
                                                                            icon={Calendar}
                                                                            label="Departure Date"
                                                                            value={formData.retirementDate}
                                                                            editMode={editMode}
                                                                            onChange={val => handleChange({ target: { name: 'retirementDate', value: val } })}
                                                                            theme={theme}
                                                                            valueClass="text-amber-500"
                                                                        />
                                                                    </div>
                                                                )}
                                                                {!editMode && (formData.status?.toLowerCase() === 'inactive' || formData.status?.toLowerCase() === 'former') && formData.retirementDate && (
                                                                    <div className="mt-2 pl-4 border-l-2 border-amber-500/30">
                                                                        <DateSelectField
                                                                            icon={Calendar}
                                                                            label="Departure Date"
                                                                            value={formData.retirementDate}
                                                                            editMode={false}
                                                                            theme={theme}
                                                                            valueClass={theme === 'dark' ? "text-amber-200" : "text-amber-700"}
                                                                        />
                                                                    </div>
                                                                )}
                                                            </div>
                                                            {/* Group | Solo: two columns */}
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                                                <div className="space-y-4">
                                                                    <p className={cn("text-[10px] font-black uppercase tracking-widest", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>Group</p>
                                                                    <CompanySelect
                                                                        label="Company (Group)"
                                                                        value={formData.company}
                                                                        name="company"
                                                                        onChange={handleChange}
                                                                        companies={companies}
                                                                        editMode={editMode}
                                                                        theme={theme}
                                                                        onClick={(!editMode && onSearch && formData.company) ? () => { onSearch(formData.company); onClose(); } : undefined}
                                                                        highlighted={highlightedChanges?.company}
                                                                        hideWhenEmpty
                                                                    />
                                                                    <DateSelectField icon={Activity} label="Debut Date (Group)" value={formData.debutDate} editMode={editMode} onChange={val => handleChange({ target: { name: 'debutDate', value: val } })} theme={theme} highlighted={highlightedChanges?.debutDate} />
                                                                </div>
                                                                <div className="space-y-4">
                                                                    <p className={cn("text-[10px] font-black uppercase tracking-widest", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>Solo</p>
                                                                    {(editMode || formData.soloCompany) && (
                                                                        <CompanySelect
                                                                            label="Company"
                                                                            value={formData.soloCompany}
                                                                            name="soloCompany"
                                                                            onChange={handleChange}
                                                                            companies={companies}
                                                                            editMode={editMode}
                                                                            theme={theme}
                                                                            onClick={(!editMode && formData.soloCompany) ? () => { onSearch && onSearch(formData.soloCompany); onClose(); } : undefined}
                                                                            highlighted={highlightedChanges?.soloCompany}
                                                                        />
                                                                    )}
                                                                    {(editMode || formData.soloDebutDate) && (
                                                                        <DateSelectField icon={Activity} label="Debut Date" value={formData.soloDebutDate} editMode={editMode} onChange={val => handleChange({ target: { name: 'soloDebutDate', value: val } })} theme={theme} highlighted={highlightedChanges?.soloDebutDate} />
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="space-y-2">
                                                                <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] mb-1 block">Sub-units</label>
                                                                <div className="space-y-2">
                                                                    {(formData.subUnits || []).map((item, index) => (
                                                                        <div key={index} className="flex gap-2">
                                                                            <input
                                                                                value={typeof item === 'object' ? (item.group || '') : String(item)}
                                                                                onChange={(e) => handleUpdateSubUnit(index, 'group', e.target.value)}
                                                                                placeholder="Sub-unit / Group Name"
                                                                                className={cn(
                                                                                    "flex-1 rounded-2xl p-3 transition-all duration-300 focus:outline-none border-2 text-sm font-bold",
                                                                                    theme === 'dark'
                                                                                        ? "bg-slate-800/50 text-white border-white/5 focus:border-brand-pink"
                                                                                        : "bg-slate-50 text-slate-900 border-slate-100 focus:border-brand-pink",
                                                                                    highlightedChanges?.subUnits && "border-brand-pink/50 bg-brand-pink/5"
                                                                                )}
                                                                            />
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleRemoveSubUnit(index)}
                                                                                className={cn(
                                                                                    "p-3 rounded-2xl border-2 transition-colors",
                                                                                    theme === 'dark'
                                                                                        ? "border-red-500/20 text-red-400 hover:bg-red-500/10"
                                                                                        : "border-red-200 text-red-500 hover:bg-red-50"
                                                                                )}
                                                                            >
                                                                                <Trash2 size={16} />
                                                                            </button>
                                                                        </div>
                                                                    ))}
                                                                    <button
                                                                        type="button"
                                                                        onClick={handleAddSubUnit}
                                                                        className={cn(
                                                                            "w-full py-3 rounded-2xl border-2 border-dashed text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all",
                                                                            theme === 'dark'
                                                                                ? "border-white/10 text-slate-400 hover:border-brand-pink/50 hover:text-brand-pink hover:bg-brand-pink/5"
                                                                                : "border-slate-200 text-slate-500 hover:border-brand-pink/50 hover:text-brand-pink hover:bg-brand-pink/5"
                                                                        )}
                                                                    >
                                                                        <Plus size={16} /> Add Sub-unit
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <div className="sm:col-span-2 space-y-2">
                                                                <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] mb-1 block">Former Companies (Group)</label>
                                                                <div className="space-y-2">
                                                                    {(formData.formerCompanies || []).map((item, index) => {
                                                                        const companyVal = typeof item === 'string' ? item : item.company;
                                                                        const inList = companies.some(c => c.name === companyVal);
                                                                        const selectVal = inList ? companyVal : (companyVal ? '__other__' : '');
                                                                        const inputClass = cn("flex-1 rounded-2xl p-3 transition-all duration-300 focus:outline-none border-2 text-sm font-bold", theme === 'dark' ? "bg-slate-800/50 text-white border-white/5 focus:border-brand-pink" : "bg-slate-50 text-slate-900 border-slate-100 focus:border-brand-pink", highlightedChanges?.formerCompanies && "border-brand-pink/50 bg-brand-pink/5");
                                                                        return (
                                                                        <div key={index} className="flex gap-2 items-center flex-wrap">
                                                                            <select
                                                                                value={selectVal}
                                                                                onChange={e => handleUpdateFormerCompany(index, 'company', e.target.value === '__other__' ? '' : e.target.value)}
                                                                                className={cn(inputClass, "flex-1 min-w-[140px] [&>option]:bg-slate-900")}
                                                                            >
                                                                                <option value="">Select company...</option>
                                                                                {companies.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                                                                <option value="__other__">Other (type manually)</option>
                                                                            </select>
                                                                            {!inList && (
                                                                                <input
                                                                                    value={companyVal}
                                                                                    onChange={(e) => handleUpdateFormerCompany(index, 'company', e.target.value)}
                                                                                    placeholder="Company Name"
                                                                                    className={cn(inputClass, "flex-1 min-w-[120px]")}
                                                                                />
                                                                            )}
                                                                            <input
                                                                                value={typeof item === 'string' ? '' : item.duration}
                                                                                onChange={(e) => handleUpdateFormerCompany(index, 'duration', e.target.value)}
                                                                                placeholder="Duration (e.g. 2018-2020)"
                                                                                className={cn(
                                                                                    "w-1/3 rounded-2xl p-3 transition-all duration-300 focus:outline-none border-2 text-sm font-bold",
                                                                                    theme === 'dark'
                                                                                        ? "bg-slate-800/50 text-white border-white/5 focus:border-brand-pink"
                                                                                        : "bg-slate-50 text-slate-900 border-slate-100 focus:border-brand-pink"
                                                                                )}
                                                                            />
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleRemoveFormerCompany(index)}
                                                                                className={cn(
                                                                                    "p-3 rounded-2xl border-2 transition-colors",
                                                                                    theme === 'dark'
                                                                                        ? "border-red-500/20 text-red-400 hover:bg-red-500/10"
                                                                                        : "border-red-200 text-red-500 hover:bg-red-50"
                                                                                )}
                                                                            >
                                                                                <Trash2 size={16} />
                                                                            </button>
                                                                        </div>
                                                                    );
                                                                    })}
                                                                    <button
                                                                        type="button"
                                                                        onClick={handleAddFormerCompany}
                                                                        className={cn(
                                                                            "w-full py-3 rounded-2xl border-2 border-dashed text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all",
                                                                            theme === 'dark'
                                                                                ? "border-white/10 text-slate-400 hover:border-brand-pink/50 hover:text-brand-pink hover:bg-brand-pink/5"
                                                                                : "border-slate-200 text-slate-500 hover:border-brand-pink/50 hover:text-brand-pink hover:bg-brand-pink/5"
                                                                        )}
                                                                    >
                                                                        <Plus size={16} /> Add Former Company (Group)
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <div className="sm:col-span-2 space-y-2">
                                                                <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] mb-1 block">Former Companies</label>
                                                                <div className="space-y-2">
                                                                    {(formData.soloFormerCompanies || []).map((item, index) => {
                                                                        const companyVal = typeof item === 'string' ? item : item.company;
                                                                        const inList = companies.some(c => c.name === companyVal);
                                                                        const selectVal = inList ? companyVal : (companyVal ? '__other__' : '');
                                                                        const inputClass = cn("flex-1 rounded-2xl p-3 transition-all duration-300 focus:outline-none border-2 text-sm font-bold", theme === 'dark' ? "bg-slate-800/50 text-white border-white/5 focus:border-brand-pink" : "bg-slate-50 text-slate-900 border-slate-100 focus:border-brand-pink", highlightedChanges?.soloFormerCompanies && "border-brand-pink/50 bg-brand-pink/5");
                                                                        return (
                                                                        <div key={index} className="flex gap-2 items-center flex-wrap">
                                                                            <select
                                                                                value={selectVal}
                                                                                onChange={e => handleUpdateFormerCompanySolo(index, 'company', e.target.value === '__other__' ? '' : e.target.value)}
                                                                                className={cn(inputClass, "flex-1 min-w-[140px] [&>option]:bg-slate-900")}
                                                                            >
                                                                                <option value="">Select company...</option>
                                                                                {companies.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                                                                <option value="__other__">Other (type manually)</option>
                                                                            </select>
                                                                            {!inList && (
                                                                                <input
                                                                                    value={companyVal}
                                                                                    onChange={(e) => handleUpdateFormerCompanySolo(index, 'company', e.target.value)}
                                                                                    placeholder="Company Name"
                                                                                    className={cn(inputClass, "flex-1 min-w-[120px]")}
                                                                                />
                                                                            )}
                                                                            <input
                                                                                value={typeof item === 'string' ? '' : item.duration}
                                                                                onChange={(e) => handleUpdateFormerCompanySolo(index, 'duration', e.target.value)}
                                                                                placeholder="Duration (e.g. 2018-2020)"
                                                                                className={cn(
                                                                                    "w-1/3 rounded-2xl p-3 transition-all duration-300 focus:outline-none border-2 text-sm font-bold",
                                                                                    theme === 'dark'
                                                                                        ? "bg-slate-800/50 text-white border-white/5 focus:border-brand-pink"
                                                                                        : "bg-slate-50 text-slate-900 border-slate-100 focus:border-brand-pink"
                                                                                )}
                                                                            />
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleRemoveFormerCompanySolo(index)}
                                                                                className={cn(
                                                                                    "p-3 rounded-2xl border-2 transition-colors",
                                                                                    theme === 'dark'
                                                                                        ? "border-red-500/20 text-red-400 hover:bg-red-500/10"
                                                                                        : "border-red-200 text-red-500 hover:bg-red-50"
                                                                                )}
                                                                            >
                                                                                <Trash2 size={16} />
                                                                            </button>
                                                                        </div>
                                                                    );
                                                                    })}
                                                                    <button
                                                                        type="button"
                                                                        onClick={handleAddFormerCompanySolo}
                                                                        className={cn(
                                                                            "w-full py-3 rounded-2xl border-2 border-dashed text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all",
                                                                            theme === 'dark'
                                                                                ? "border-white/10 text-slate-400 hover:border-brand-pink/50 hover:text-brand-pink hover:bg-brand-pink/5"
                                                                                : "border-slate-200 text-slate-500 hover:border-brand-pink/50 hover:text-brand-pink hover:bg-brand-pink/5"
                                                                        )}
                                                                    >
                                                                        <Plus size={16} /> Add Former Company
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <div className="sm:col-span-2 space-y-2">
                                                                <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] mb-1 block">Positions</label>
                                                                <input
                                                                    value={formData.positions?.join(', ') || ''}
                                                                    onChange={handlePositionsChange}
                                                                    className={cn(
                                                                        "w-full rounded-2xl p-4 transition-all duration-300 focus:outline-none border-2 text-sm font-bold",
                                                                        theme === 'dark'
                                                                            ? "bg-slate-800/50 text-white border-white/5 focus:border-brand-pink"
                                                                            : "bg-slate-50 text-slate-900 border-slate-100 focus:border-brand-pink",
                                                                        highlightedChanges?.positions && "border-brand-pink/50 bg-brand-pink/5"
                                                                    )}
                                                                    placeholder="Lead Vocalist, Main Dancer..."
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Section 4: Media & Links */}
                                                    <div className="space-y-4">
                                                        <h3 className={cn("text-sm font-black uppercase tracking-widest border-b pb-2", theme === 'dark' ? "text-slate-400 border-white/10" : "text-slate-500 border-slate-200")}>Media & Links</h3>
                                                        <div className="space-y-4">
                                                            <DetailItem icon={Instagram} label="Instagram URL" value={formData.instagram} editMode={editMode} name="instagram" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.instagram} />
                                                            <DetailItem icon={Facebook} label="Facebook URL" value={formData.facebook} editMode={editMode} name="facebook" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.facebook} />
                                                            <DetailItem icon={TiktokIcon} label="TikTok URL" value={formData.tiktok} editMode={editMode} name="tiktok" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.tiktok} />
                                                            <DetailItem icon={XIcon} label="X URL" value={formData.twitter} editMode={editMode} name="twitter" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.twitter} />
                                                            <DetailItem icon={Youtube} label="YouTube URL" value={formData.youtube} editMode={editMode} name="youtube" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.youtube} />

                                                            {/* Videos Section */}
                                                            <div className="space-y-3 pt-2 border-t border-dashed border-slate-200 dark:border-slate-800">
                                                                <div className="flex items-center justify-between">
                                                                    <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2">
                                                                        <Youtube size={12} /> Videos / Works
                                                                    </label>
                                                                    <button type="button" onClick={addVideo} className="flex items-center gap-1 text-xs text-brand-pink font-black uppercase tracking-wider hover:underline">
                                                                        <Plus size={12} /> Add Video
                                                                    </button>
                                                                </div>
                                                                {(formData.videos || []).map((video, idx) => (
                                                                    <div key={idx} className="flex gap-2 items-center">
                                                                        <input value={video.title} onChange={e => handleVideoChange(idx, 'title', e.target.value)} className={cn("w-1/3 rounded-2xl py-3 px-4 border-2 focus:outline-none transition-all text-xs font-bold", theme === 'dark' ? "bg-slate-900 border-white/5 focus:border-brand-pink text-white" : "bg-slate-50 border-slate-100 focus:border-brand-pink text-slate-900 shadow-inner")} placeholder="Title (e.g. MV)" />
                                                                        <input value={video.url} onChange={e => handleVideoChange(idx, 'url', e.target.value)} className={cn("flex-1 rounded-2xl py-3 px-4 border-2 focus:outline-none transition-all text-xs font-bold", theme === 'dark' ? "bg-slate-900 border-white/5 focus:border-brand-pink text-white" : "bg-slate-50 border-slate-100 focus:border-brand-pink text-slate-900 shadow-inner")} placeholder="YouTube URL..." />
                                                                        <button type="button" onClick={() => removeVideo(idx)} className={cn("p-3 rounded-2xl transition-colors shrink-0", theme === 'dark' ? "bg-slate-800 text-red-400 hover:bg-red-900/40" : "bg-red-50 text-red-500 hover:bg-red-100")}><Trash2 size={16} /></button>
                                                                    </div>
                                                                ))}
                                                                {(!formData.videos || formData.videos.length === 0) && <p className="text-[10px] text-slate-500 font-medium">* Add YouTube links for MVs, Fancams, etc.</p>}
                                                            </div>

                                                            <div className="space-y-2">
                                                                <div className="flex items-center justify-between mb-1">
                                                                    <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2">
                                                                        <Globe size={12} /> Photo URL
                                                                    </label>
                                                                    <input
                                                                        type="file"
                                                                        ref={fileInputRef}
                                                                        onChange={handleFileUpload}
                                                                        className="hidden"
                                                                        accept="image/*"
                                                                    />
                                                                    <div className="flex items-center gap-2">
                                                                        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="flex items-center gap-1 text-xs text-brand-pink font-black uppercase tracking-wider hover:underline disabled:opacity-50">
                                                                            {isUploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                                                                            {isUploading ? `Uploading ${Math.round(uploadProgress)}%` : 'Upload'}
                                                                        </button>
                                                                        {formData.image && (
                                                                            <button type="button" onClick={handleDeleteProfileImage} className="flex items-center gap-1 text-xs text-red-500 font-black uppercase tracking-wider hover:underline disabled:opacity-50">
                                                                                <Trash2 size={12} /> Delete
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <div className="relative group/input">
                                                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within/input:text-brand-pink transition-colors">
                                                                        <Globe size={18} />
                                                                    </div>
                                                                    <input
                                                                        name="image"
                                                                        value={formData.image}
                                                                        onChange={handleChange}
                                                                        className={cn(
                                                                            "w-full rounded-2xl py-4 pl-12 pr-6 border-2 focus:outline-none transition-all text-sm font-bold",
                                                                            theme === 'dark'
                                                                                ? "bg-slate-900 border-white/5 focus:border-brand-pink text-white"
                                                                                : "bg-slate-50 border-slate-100 focus:border-brand-pink text-slate-900 shadow-inner",
                                                                            highlightedChanges?.image && "border-brand-pink/50 bg-brand-pink/5"
                                                                        )}
                                                                        placeholder="Paste image URL..."
                                                                    />
                                                                </div>
                                                                <p className="text-xs text-slate-500 font-medium pl-1">
                                                                    💡 Tip: You can use image hosting links such as <a href="https://postimages.org/" target="_blank" className="text-brand-pink hover:underline">postimages.org</a>.
                                                                </p>
                                                            </div>

                                                            {/* Gallery Management */}
                                                            <div className="pt-4 space-y-3 border-t border-dashed border-slate-200 dark:border-slate-800">
                                                                <div className="flex items-center justify-between">
                                                                    <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2">
                                                                        <Globe size={12} />
                                                                        Gallery
                                                                    </label>
                                                                    <div className="flex gap-3">
                                                                        <input
                                                                            type="file"
                                                                            multiple
                                                                            ref={galleryInputRef}
                                                                            className="hidden"
                                                                            onChange={handleGalleryUpload}
                                                                            accept="image/*"
                                                                        />
                                                                        <button type="button" onClick={() => galleryInputRef.current?.click()} disabled={isUploading} className="flex items-center gap-1 text-xs text-brand-pink font-black uppercase tracking-wider hover:underline disabled:opacity-50">
                                                                            {isUploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                                                                            Upload
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                                <Reorder.Group axis="y" values={formData.gallery || []} onReorder={(newGallery) => setFormData(prev => ({ ...prev, gallery: newGallery }))} className="space-y-2">
                                                                    {(formData.gallery || []).map((url, idx) => (
                                                                        <Reorder.Item
                                                                            key={`${url}-${idx}`}
                                                                            value={url}
                                                                            className="flex gap-2 items-center"
                                                                        >
                                                                            <div className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-brand-pink p-1 shrink-0">
                                                                                <GripVertical size={16} />
                                                                            </div>
                                                                            <div className={cn("flex-1 min-w-0 flex items-center gap-3 rounded-2xl border-2 overflow-hidden", theme === 'dark' ? "bg-slate-900 border-white/5" : "bg-slate-50 border-slate-100")}>
                                                                                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-700">
                                                                                    {url ? (
                                                                                        <img src={convertDriveLink(url)} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.onerror = null; e.target.src = ''; e.target.style.display = 'none'; }} />
                                                                                    ) : null}
                                                                                </div>
                                                                                <span className="text-xs font-medium text-slate-500 truncate">Gallery {idx + 1}</span>
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => removeGalleryImage(idx)}
                                                                                className={cn(
                                                                                    "p-3 rounded-2xl transition-colors shrink-0",
                                                                                    theme === 'dark' ? "bg-slate-800 text-red-400 hover:bg-red-900/40" : "bg-red-50 text-red-500 hover:bg-red-100"
                                                                                )}
                                                                            >
                                                                                <Trash2 size={16} />
                                                                            </button>
                                                                        </Reorder.Item>
                                                                    ))}
                                                                </Reorder.Group>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Section 5: Awards */}
                                                    <div className="space-y-4">
                                                        <h3 className={cn("text-sm font-black uppercase tracking-widest border-b pb-2", theme === 'dark' ? "text-slate-400 border-white/10" : "text-slate-500 border-slate-200")}>Awards</h3>
                                                        <div className={cn("p-4 rounded-2xl border-2 space-y-3", theme === 'dark' ? "bg-slate-800/30 border-white/5" : "bg-slate-50 border-slate-100")}>
                                                            <div className="grid grid-cols-2 gap-3">
                                                                <select value={newAward.category} onChange={e => setNewAward({ ...newAward, category: e.target.value, show: '', award: '' })} className={cn("p-2 rounded-xl text-xs font-bold outline-none border", theme === 'dark' ? "bg-slate-900 border-white/10 text-white" : "bg-white border-slate-200 text-slate-900")}>
                                                                    {Object.keys(awardData).map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                                                </select>
                                                                <input type="number" value={newAward.year} onChange={e => setNewAward({ ...newAward, year: e.target.value })} className={cn("p-2 rounded-xl text-xs font-bold outline-none border", theme === 'dark' ? "bg-slate-900 border-white/10 text-white" : "bg-white border-slate-200 text-slate-900")} placeholder="Year" />
                                                            </div>
                                                            <div className="grid grid-cols-1 gap-3">
                                                                <select value={newAward.show} onChange={e => setNewAward({ ...newAward, show: e.target.value, award: '' })} className={cn("p-2 rounded-xl text-xs font-bold outline-none border", theme === 'dark' ? "bg-slate-900 border-white/10 text-white" : "bg-white border-slate-200 text-slate-900")}>
                                                                    <option value="">Select Award Show</option>
                                                                    {newAward.category && awardData[newAward.category] && Object.keys(awardData[newAward.category]).map(show => <option key={show} value={show}>{show}</option>)}
                                                                </select>
                                                                <div className="relative">
                                                                    <select
                                                                        value={newAward.award}
                                                                        onChange={e => {
                                                                            if (e.target.value === 'search_input') return;
                                                                            setNewAward({ ...newAward, award: e.target.value });
                                                                        }}
                                                                        disabled={!newAward.show}
                                                                        className={cn("w-full p-2 rounded-xl text-xs font-bold outline-none border appearance-none", theme === 'dark' ? "bg-slate-900 border-white/10 text-white" : "bg-white border-slate-200 text-slate-900")}
                                                                    >
                                                                        <option value="">Select Award</option>
                                                                        {newAward.show && awardData[newAward.category] && awardData[newAward.category][newAward.show] && awardData[newAward.category][newAward.show].filter(award => award.toLowerCase().includes(awardSearch.toLowerCase())).map(award => <option key={award} value={award}>{award}</option>)}
                                                                    </select>
                                                                    {newAward.show && <input type="text" value={awardSearch} onChange={e => setAwardSearch(e.target.value)} placeholder="Search..." className={cn("absolute top-0 right-8 h-full w-24 bg-transparent text-xs font-bold outline-none text-right pr-2 placeholder:text-slate-500", theme === 'dark' ? "text-white" : "text-slate-900")} onClick={e => e.stopPropagation()} />}
                                                                </div>
                                                                <input
                                                                    placeholder="Award Image URL (Optional)"
                                                                    value={newAward.image || ''}
                                                                    onChange={e => setNewAward({ ...newAward, image: e.target.value })}
                                                                    className={cn("p-2 rounded-xl text-xs font-bold outline-none border", theme === 'dark' ? "bg-slate-900 border-white/10 text-white" : "bg-white border-slate-200 text-slate-900")}
                                                                />
                                                            </div>
                                                            <div className="flex gap-2">
                                                                <motion.button whileTap={{ scale: 0.95 }} type="button" onClick={handleAddAward} disabled={!newAward.show || !newAward.award} className={cn(
                                                                    "flex-1 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-50",
                                                                    isAwardAdded ? "bg-green-500 text-white" : "bg-brand-pink text-white hover:bg-brand-pink/90"
                                                                )}>
                                                                    {isAwardAdded ? <span className="flex items-center justify-center gap-2"><Check size={14} /> Added!</span> : (editingAwardIndex !== null ? "Update Award" : "Add Award")}
                                                                </motion.button>
                                                                {editingAwardIndex !== null && (
                                                                    <motion.button whileTap={{ scale: 0.95 }} type="button" onClick={handleCancelEdit} className={cn("px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-colors", theme === 'dark' ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>
                                                                        Cancel
                                                                    </motion.button>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="space-y-2 max-h-[150px] overflow-y-auto custom-scrollbar">
                                                            <AnimatePresence mode="popLayout" initial={false}>
                                                                {(formData.awards || []).map((item, idx) => (
                                                                    <motion.div layout key={`${item.year}-${item.show}-${item.award}-${idx}`} initial={{ opacity: 0, x: -20, scale: 0.9 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 20, scale: 0.9 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} className={cn("flex items-center justify-between p-3 rounded-xl border", theme === 'dark' ? "bg-slate-900 border-white/5" : "bg-white border-slate-100", editingAwardIndex === idx && "border-brand-pink ring-1 ring-brand-pink")}>
                                                                        <div className="text-xs">
                                                                            <span className="font-black text-brand-pink mr-2">{item.year}</span>
                                                                            <span className={cn("font-bold", theme === 'dark' ? "text-white" : "text-slate-700")}>{item.show}</span>
                                                                            <div className="text-xs text-slate-500 font-medium">{item.award}</div>
                                                                        </div>
                                                                        <div className="flex gap-1">
                                                                            <button type="button" onClick={() => handleEditAward(idx)} className="text-slate-400 hover:text-brand-pink hover:bg-brand-pink/10 p-1.5 rounded-lg"><Edit2 size={14} /></button>
                                                                            <button type="button" onClick={() => handleRemoveAward(idx)} className="text-red-500 hover:bg-red-500/10 p-1.5 rounded-lg"><Trash2 size={14} /></button>
                                                                        </div>
                                                                    </motion.div>
                                                                ))}
                                                            </AnimatePresence>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                                    <DetailItem icon={User} label="Stage Name" value={formData.name} theme={theme} highlighted={highlightedChanges?.name} />
                                                    <DetailItem icon={User} label="Full Name" value={formData.fullEnglishName} editMode={editMode} name="fullEnglishName" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.fullEnglishName} />
                                                    <DetailItem
                                                        icon={Globe}
                                                        label="Korean Name"
                                                        value={formData.koreanName}
                                                        editMode={editMode}
                                                        name="koreanName"
                                                        onChange={handleChange}
                                                        theme={theme}
                                                        onAction={() => handleSpeak(formData.koreanName)}
                                                        highlighted={highlightedChanges?.koreanName}
                                                    />
                                                    <DetailItem icon={Tag} label="Other Name(s)" value={formData.otherNames} theme={theme} highlighted={highlightedChanges?.otherNames} hideWhenEmpty />
                                                    <DetailItem
                                                        icon={Heart}
                                                        label="Status"
                                                        value={
                                                            <span className={cn(
                                                                "px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-[0.1em] border flex items-center gap-2 w-fit mt-1",
                                                                formData.status === 'Inactive'
                                                                    ? "bg-red-500/10 text-red-500 border-red-500/20"
                                                                    : (theme === 'dark' ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-green-50 text-green-600 border-green-100")
                                                            )}>
                                                                <div className={cn("w-1.5 h-1.5 rounded-full", formData.status === 'Inactive' ? "bg-red-500" : "bg-green-500 animate-pulse")} />
                                                                {formData.status || 'Active'}
                                                            </span>
                                                        }
                                                        theme={theme}
                                                        highlighted={highlightedChanges?.status}
                                                        disableHoverEffect={true}
                                                    />
                                                    {formData.status === 'Inactive' && formData.retirementDate && (
                                                        <DetailItem icon={Calendar} label="Retirement Date" value={formData.retirementDate} theme={theme} highlighted={highlightedChanges?.retirementDate} />
                                                    )}
                                                    <CompanySelect
                                                        label="Company (Group)"
                                                        value={formData.company}
                                                        name="company"
                                                        onChange={handleChange}
                                                        companies={companies}
                                                        editMode={editMode}
                                                        theme={theme}
                                                        onClick={(!editMode && formData.company) ? () => { navigate(`/company/${encodeURIComponent(formData.company)}`); onClose(); } : undefined}
                                                        highlighted={highlightedChanges?.company}
                                                        hideWhenEmpty
                                                    />
                                                    {(editMode || formData.soloCompany) && (
                                                        <CompanySelect
                                                            label="Company"
                                                            value={formData.soloCompany}
                                                            name="soloCompany"
                                                            onChange={handleChange}
                                                            companies={companies}
                                                            editMode={editMode}
                                                            theme={theme}
                                                            onClick={(!editMode && formData.soloCompany) ? () => { navigate(`/company/${encodeURIComponent(formData.soloCompany)}`); onClose(); } : undefined}
                                                            highlighted={highlightedChanges?.soloCompany}
                                                        />
                                                    )}
                                                    {formData.formerCompanies?.length > 0 && (
                                                        <div className="p-2 rounded-xl transition-colors">
                                                            <p className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2 mb-1.5 opacity-80">
                                                                <History size={12} />
                                                                Former Companies (Group)
                                                            </p>
                                                            <div className={cn(
                                                                "font-black text-base md:text-lg transition-colors flex flex-col gap-1",
                                                                theme === 'dark' ? "text-slate-100" : "text-slate-900"
                                                            )}>
                                                                {[...formData.formerCompanies].sort((a, b) => {
                                                                    const getEndYear = (item) => {
                                                                        const val = typeof item === 'string' ? '' : (item.duration || '');
                                                                        const lower = val.toLowerCase();
                                                                        if (lower.includes('now') || lower.includes('present') || lower.includes('current')) return 9999;
                                                                        const match = val.match(/(\d{4})/g);
                                                                        return match ? parseInt(match[match.length - 1]) : 0;
                                                                    };
                                                                    return getEndYear(b) - getEndYear(a);
                                                                }).map((c, i) => (
                                                                    <div
                                                                        key={i}
                                                                        className="cursor-pointer group/fc w-fit"
                                                                        onClick={() => {
                                                                            const name = typeof c === 'string' ? c : c.company;
                                                                            navigate(`/company/${encodeURIComponent(name)}`);
                                                                            onClose();
                                                                        }}
                                                                    >
                                                                        <div className="leading-tight group-hover/fc:text-brand-pink transition-colors">
                                                                            {typeof c === 'string' ? c : c.company}
                                                                        </div>
                                                                        {typeof c !== 'string' && c.duration && (
                                                                            <div className="text-xs font-bold text-slate-400 mt-0.5 tracking-wide">
                                                                                ({c.duration})
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                    {formData.soloFormerCompanies?.length > 0 && (
                                                        <div className="p-2 rounded-xl transition-colors">
                                                            <p className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2 mb-1.5 opacity-80">
                                                                <History size={12} />
                                                                Former Companies
                                                            </p>
                                                            <div className={cn(
                                                                "font-black text-base md:text-lg transition-colors flex flex-col gap-1",
                                                                theme === 'dark' ? "text-slate-100" : "text-slate-900"
                                                            )}>
                                                                {[...formData.soloFormerCompanies].sort((a, b) => {
                                                                    const getEndYear = (item) => {
                                                                        const val = typeof item === 'string' ? '' : (item.duration || '');
                                                                        const lower = val.toLowerCase();
                                                                        if (lower.includes('now') || lower.includes('present') || lower.includes('current')) return 9999;
                                                                        const match = val.match(/(\d{4})/g);
                                                                        return match ? parseInt(match[match.length - 1]) : 0;
                                                                    };
                                                                    return getEndYear(b) - getEndYear(a);
                                                                }).map((c, i) => (
                                                                    <div
                                                                        key={`solo-${i}`}
                                                                        className="cursor-pointer group/fc w-fit"
                                                                        onClick={() => {
                                                                            const name = typeof c === 'string' ? c : c.company;
                                                                            navigate(`/company/${encodeURIComponent(name)}`);
                                                                            onClose();
                                                                        }}
                                                                    >
                                                                        <div className="leading-tight group-hover/fc:text-brand-pink transition-colors">
                                                                            {typeof c === 'string' ? c : c.company}
                                                                        </div>
                                                                        {typeof c !== 'string' && c.duration && (
                                                                            <div className="text-xs font-bold text-slate-400 mt-0.5 tracking-wide">
                                                                                ({c.duration})
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                    <DateSelectField icon={Activity} label="Debut Date (Group)" value={formData.debutDate} editMode={editMode} onChange={val => handleChange({ target: { name: 'debutDate', value: val } })} theme={theme} highlighted={highlightedChanges?.debutDate} />
                                                    {(editMode || formData.soloDebutDate) && (
                                                        <DateSelectField icon={Activity} label="Debut Date" value={formData.soloDebutDate} editMode={editMode} onChange={val => handleChange({ target: { name: 'soloDebutDate', value: val } })} theme={theme} highlighted={highlightedChanges?.soloDebutDate} />
                                                    )}
                                                    <DetailItem icon={Globe} label="Nationality" value={formData.nationality} editMode={editMode} name="nationality" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.nationality} hideWhenEmpty />
                                                    <DetailItem icon={MapPin} label="Birth Place" value={formData.birthPlace} editMode={editMode} name="birthPlace" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.birthPlace} hideWhenEmpty />
                                                    <DateSelectField icon={Calendar} label="Birth Date" value={formData.birthDate} editMode={editMode} onChange={val => handleChange({ target: { name: 'birthDate', value: val } })} theme={theme} highlighted={highlightedChanges?.birthDate} />
                                                    <DetailItem icon={User} label="Age" value={formData.birthDate ? `${calculateAge(formData.birthDate)} years old` : ''} theme={theme} highlighted={highlightedChanges?.birthDate} hideWhenEmpty />
                                                    <DetailItem
                                                        icon={Star}
                                                        label="Zodiac"
                                                        value={calculateZodiac(formData.birthDate)}
                                                        theme={theme}
                                                        onClick={onSearch ? () => {
                                                            onSearch(calculateZodiac(formData.birthDate).split(' ')[0]);
                                                            onClose();
                                                        } : undefined}
                                                        highlighted={highlightedChanges?.birthDate}
                                                        hideWhenEmpty
                                                    />
                                                    <DetailItem icon={Ruler} label="Height" value={formData.height} editMode={editMode} name="height" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.height} hideWhenEmpty />
                                                    <DetailItem icon={Droplet} label="Blood Type" value={formData.bloodType} editMode={editMode} name="bloodType" onChange={handleChange} theme={theme} highlighted={highlightedChanges?.bloodType} hideWhenEmpty />

                                                    <div className="sm:col-span-2 space-y-3">
                                                        <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] mb-1 block">Positions</label>
                                                        <div className="flex flex-wrap gap-2">
                                                            {formData.positions?.map((p, i) => (
                                                                <button
                                                                    key={i}
                                                                    type="button"
                                                                    onClick={onSearch ? () => {
                                                                        onSearch(p);
                                                                        onClose();
                                                                    } : undefined}
                                                                    className={cn(
                                                                        "px-5 py-2 rounded-2xl text-xs font-black uppercase tracking-wider border transition-all hover:scale-105 shadow-sm",
                                                                        theme === 'dark'
                                                                            ? "bg-slate-800 border-white/5 text-slate-300"
                                                                            : "bg-white border-slate-200 text-slate-600",
                                                                        onSearch && "cursor-pointer hover:text-brand-pink hover:border-brand-pink/30 hover:bg-brand-pink/5",
                                                                        highlightedChanges?.positions && "border-brand-pink/50 bg-brand-pink/5"
                                                                    )}>
                                                                    {p}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div className="sm:col-span-2 space-y-3">
                                                        <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] mb-1 block flex items-center gap-2">
                                                            <Trophy size={12} /> Awards <span className="text-brand-pink ml-1">({(formData.awards || []).length})</span>
                                                        </label>
                                                        <div className="space-y-2 pl-2">
                                                            {(formData.awards || []).length > 0 ? (
                                                                <>
                                                                    {groupedAwards.sortedYears.map(year => (
                                                                        <div key={year} className={cn("relative pl-8 pb-8 border-l-2 last:border-l-0 last:pb-0", theme === 'dark' ? "border-white/10" : "border-slate-200")}>
                                                                            <div className={cn(
                                                                                "absolute -left-[9px] top-0 w-4 h-4 rounded-full border-4",
                                                                                theme === 'dark' ? "bg-brand-pink border-slate-900" : "bg-brand-pink border-white"
                                                                            )} />
                                                                            <h5 className={cn("text-2xl font-black mb-4 leading-none -mt-1.5", theme === 'dark' ? "text-white" : "text-slate-900")}>{year}</h5>
                                                                            <div className="grid grid-cols-1 gap-3">
                                                                                {groupedAwards.groups[year].map((award, i) => (
                                                                                    <div key={i} className={cn(
                                                                                        "p-4 rounded-2xl border flex items-center gap-4 transition-all hover:scale-[1.01] hover:shadow-lg",
                                                                                        theme === 'dark' ? "bg-slate-800/40 border-white/5 hover:bg-slate-800/60" : "bg-white border-slate-100 hover:border-slate-200 shadow-sm",
                                                                                        award.image && "cursor-pointer"
                                                                                    )} onClick={() => award.image && setSelectedAward(award)}>
                                                                                        <div className={cn("p-3 rounded-xl shrink-0", theme === 'dark' ? "bg-yellow-500/10 text-yellow-500" : "bg-yellow-50 text-yellow-600")}>
                                                                                            <Trophy size={20} />
                                                                                        </div>
                                                                                        <div>
                                                                                            <p className={cn("font-bold text-base", theme === 'dark' ? "text-white" : "text-slate-900")}>{award.show}</p>
                                                                                            <p className={cn("text-xs font-medium mt-0.5", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>{award.award}</p>
                                                                                        </div>
                                                                                        {award.image && <ImageIcon size={16} className="text-slate-500 ml-auto opacity-50" />}
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                    {groupedAwards.legacy.length > 0 && (
                                                                        <div className="relative pl-8 pt-8">
                                                                            <h5 className={cn("text-xl font-black mb-4 leading-none", theme === 'dark' ? "text-white" : "text-slate-900")}>Others</h5>
                                                                            <div className="flex flex-wrap gap-2">
                                                                                {groupedAwards.legacy.map((award, i) => (
                                                                                    <span key={i} className={cn(
                                                                                        "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border flex items-center gap-2",
                                                                                        theme === 'dark' ? "bg-slate-800 border-white/5 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-600"
                                                                                    )}>
                                                                                        <Trophy size={12} className="text-slate-400" />
                                                                                        {award}
                                                                                    </span>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </>
                                                            ) : (
                                                                <p className="text-slate-500 italic text-sm">No awards recorded yet.</p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {(formData.videos && formData.videos.length > 0) && (
                                                        <div className="sm:col-span-2 space-y-3 pt-6 border-t border-dashed border-slate-200 dark:border-slate-800">
                                                            <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] mb-2 block flex items-center gap-2">
                                                                <Youtube size={12} /> Featured Videos
                                                            </label>
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                                {formData.videos.map((video, idx) => {
                                                                    const embedSrc = getYouTubeEmbedSrc(video.url) || '';
                                                                    const idMatch = embedSrc.match(/\/embed\/([^?&/]+)/);
                                                                    const thumbId = idMatch && idMatch[1] !== 'videoseries' ? idMatch[1] : null;
                                                                    const thumbUrl = thumbId ? `https://img.youtube.com/vi/${thumbId}/hqdefault.jpg` : null;
                                                                    return (
                                                                        <button
                                                                            key={idx}
                                                                            type="button"
                                                                            onClick={() => setActiveVideo(video)}
                                                                            className="space-y-2 text-left group/vid cursor-pointer focus:outline-none"
                                                                        >
                                                                            <div className="rounded-2xl overflow-hidden shadow-lg aspect-video bg-black relative border border-white/10">
                                                                                {thumbUrl ? (
                                                                                    <img
                                                                                        src={thumbUrl}
                                                                                        alt={video.title || 'Video thumbnail'}
                                                                                        loading="lazy"
                                                                                        className="w-full h-full object-cover transition-transform duration-500 group-hover/vid:scale-105"
                                                                                    />
                                                                                ) : (
                                                                                    <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500">
                                                                                        <Youtube size={36} />
                                                                                    </div>
                                                                                )}
                                                                                <div className="absolute inset-0 bg-black/30 group-hover/vid:bg-black/45 transition-colors flex items-center justify-center">
                                                                                    <div className="w-12 h-12 rounded-full bg-red-600/95 text-white flex items-center justify-center shadow-xl transition-transform duration-300 group-hover/vid:scale-110">
                                                                                        <PlayCircle size={26} fill="currentColor" className="text-white" />
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                            <p className={cn("text-xs font-bold truncate group-hover/vid:text-brand-pink transition-colors", theme === 'dark' ? "text-white" : "text-slate-900")}>{video.title || 'Untitled'}</p>
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Social Links Section */}
                                                    {(formData.instagram || formData.twitter) && (
                                                        <div className="sm:col-span-2 pt-6 border-t border-dashed border-slate-200 dark:border-slate-800">
                                                            <h3 className={cn(
                                                                "text-sm font-black uppercase tracking-widest mb-4 flex items-center gap-2",
                                                                theme === 'dark' ? "text-slate-400" : "text-slate-500"
                                                            )}>
                                                                <Globe size={14} />
                                                                Social Media
                                                            </h3>
                                                            <div className="flex flex-wrap gap-3">
                                                                {formData.instagram && (
                                                                    <a
                                                                        href={formData.instagram}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={cn(
                                                                            "inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-linear-to-tr from-brand-pink/10 to-brand-purple/10 border border-brand-pink/20 text-brand-pink font-black uppercase text-xs tracking-widest hover:scale-105 transition-all shadow-md active:scale-95",
                                                                            highlightedChanges?.instagram && "ring-2 ring-brand-pink ring-offset-2 ring-offset-slate-900"
                                                                        )}
                                                                    >
                                                                        <Instagram size={20} /> Instagram
                                                                    </a>
                                                                )}
                                                                {formData.twitter && (
                                                                    <a
                                                                        href={formData.twitter}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={cn(
                                                                            "inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-linear-to-tr from-sky-500/10 to-blue-500/10 border border-sky-500/20 text-sky-500 font-black uppercase text-xs tracking-widest hover:scale-105 transition-all shadow-md active:scale-95",
                                                                            highlightedChanges?.twitter && "ring-2 ring-brand-pink ring-offset-2 ring-offset-slate-900"
                                                                        )}
                                                                    >
                                                                        <XIcon size={20} /> X
                                                                    </a>
                                                                )}
                                                                {formData.facebook && (
                                                                    <a
                                                                        href={formData.facebook}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={cn(
                                                                            "inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-linear-to-tr from-blue-500/10 to-indigo-500/10 border border-blue-500/20 text-blue-500 font-black uppercase text-xs tracking-widest hover:scale-105 transition-all shadow-md active:scale-95",
                                                                            highlightedChanges?.facebook && "ring-2 ring-brand-pink ring-offset-2 ring-offset-slate-900"
                                                                        )}
                                                                    >
                                                                        <Facebook size={20} /> Facebook
                                                                    </a>
                                                                )}
                                                                {formData.youtube && (
                                                                    <a
                                                                        href={formData.youtube}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={cn(
                                                                            "inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-gradient-to-tr from-red-500/10 to-orange-500/10 border border-red-500/20 text-red-500 font-black uppercase text-xs tracking-widest hover:scale-105 transition-all shadow-md active:scale-95",
                                                                            highlightedChanges?.youtube && "ring-2 ring-brand-pink ring-offset-2 ring-offset-slate-900"
                                                                        )}
                                                                    >
                                                                        <Youtube size={20} /> YouTube
                                                                    </a>
                                                                )}
                                                                {formData.tiktok && (
                                                                    <a
                                                                        href={formData.tiktok}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={cn(
                                                                            "inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-gradient-to-tr font-black uppercase text-xs tracking-widest hover:scale-105 transition-all shadow-md active:scale-95",
                                                                            theme === 'dark'
                                                                                ? "from-white/10 to-slate-200/5 border border-white/20 text-white"
                                                                                : "from-black/5 to-slate-900/5 border border-black/10 text-black",
                                                                            highlightedChanges?.tiktok && "ring-2 ring-brand-pink ring-offset-2 ring-offset-slate-900"
                                                                        )}
                                                                    >
                                                                        <TiktokIcon size={20} /> TikTok
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Similar Idols Section */}
                                                    {similarIdols.length > 0 && (
                                                        <div className="sm:col-span-2 pt-8 border-t border-dashed border-slate-200 dark:border-slate-800">
                                                            <h3 className={cn(
                                                                "text-sm font-black uppercase tracking-widest mb-4 flex items-center gap-2",
                                                                theme === 'dark' ? "text-slate-400" : "text-slate-500"
                                                            )}>
                                                                <Users size={14} />
                                                                Similar Artists
                                                            </h3>
                                                            <div className="grid grid-cols-2 gap-4">
                                                                {similarIdols.map((simIdol, idx) => {
                                                                    const mergedIdol = idols.find(i => i.id === simIdol.id)
                                                                        ? { ...simIdol, ...idols.find(i => i.id === simIdol.id) }
                                                                        : { ...simIdol, isFavorite: user ? (simIdol.favoritedBy || []).includes(user.uid || user.id) : false };
                                                                    return (
                                                                    <IdolCard
                                                                        key={simIdol.id || `similar-${idx}`}
                                                                        idol={mergedIdol}
                                                                        groups={groups}
                                                                        onLike={() => onLike(simIdol.id)}
                                                                        onClick={(clickedIdol) => {
                                                                            if (onIdolClick) {
                                                                                onIdolClick(clickedIdol);
                                                                            } else {
                                                                                navigate(`/idol/${clickedIdol.id}`);
                                                                                onClose();
                                                                            }
                                                                        }}
                                                                        searchTerm=""
                                                                    />
                                                                ); })}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Discography Tab Content */}
                                    {!editMode && activeTab === 'discography' && (
                                        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                            {(formData.albums || []).length > 0 ? (
                                                (() => {
                                                    const { albums, mini, singles, other } = groupAlbumsByType(formData.albums || []);
                                                    const Card = ({ album, idx }) => (
                                                        <motion.div key={idx} whileHover={{ y: -8 }} onClick={() => setSelectedAlbum(album)} className={cn("group cursor-pointer rounded-2xl overflow-hidden border shadow-sm hover:shadow-xl transition-all duration-300", theme === 'dark' ? "bg-slate-800/50 border-white/5 hover:border-brand-pink/50" : "bg-white border-slate-100 hover:border-brand-pink/50")}>
                                                            <div className="aspect-square overflow-hidden relative bg-slate-100 dark:bg-slate-800">
                                                                <img src={convertDriveLink(album.cover)} alt={album.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 group-hover:rotate-2" loading="lazy" />
                                                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                                                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-50 group-hover:scale-100">
                                                                    <div className="p-3 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white shadow-xl"><PlayCircle size={24} fill="currentColor" /></div>
                                                                </div>
                                                                {album.date && <div className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-bold text-white uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity duration-300 transform translate-y-2 group-hover:translate-y-0">{new Date(album.date).getFullYear()}</div>}
                                                            </div>
                                                            <div className="p-3 relative">
                                                                <h4 className={cn("font-bold text-xs leading-tight mb-1 line-clamp-1 group-hover:text-brand-pink transition-colors", theme === 'dark' ? "text-slate-200" : "text-slate-800")}>{album.title}</h4>
                                                                <div className="flex items-center justify-between">
                                                                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">{album.tracks?.length || 0} Tracks</p>
                                                                    {album.youtube && <Youtube size={12} className="text-red-500" />}
                                                                </div>
                                                            </div>
                                                        </motion.div>
                                                    );
                                                    return (
                                                        <>
                                                            {albums.length > 0 && <div><h4 className={cn("text-xs font-black uppercase tracking-widest mb-3 flex items-center gap-2", theme === 'dark' ? "text-slate-400" : "text-slate-500")}><div className="w-4 h-0.5 bg-brand-purple rounded-full" /> Albums</h4><div className="grid grid-cols-2 sm:grid-cols-3 gap-4">{albums.map((a, i) => <Card key={i} album={a} idx={i} />)}</div></div>}
                                                            {mini.length > 0 && <div><h4 className={cn("text-xs font-black uppercase tracking-widest mb-3 flex items-center gap-2", theme === 'dark' ? "text-slate-400" : "text-slate-500")}><div className="w-4 h-0.5 bg-brand-purple/70 rounded-full" /> Mini Albums & EPs</h4><div className="grid grid-cols-2 sm:grid-cols-3 gap-4">{mini.map((a, i) => <Card key={i} album={a} idx={i} />)}</div></div>}
                                                            {singles.length > 0 && <div><h4 className={cn("text-xs font-black uppercase tracking-widest mb-3 flex items-center gap-2", theme === 'dark' ? "text-slate-400" : "text-slate-500")}><div className="w-4 h-0.5 bg-brand-pink/70 rounded-full" /> Singles</h4><div className="grid grid-cols-2 sm:grid-cols-3 gap-4">{singles.map((a, i) => <Card key={i} album={a} idx={i} />)}</div></div>}
                                                            {other.length > 0 && <div><h4 className={cn("text-xs font-black uppercase tracking-widest mb-3 flex items-center gap-2", theme === 'dark' ? "text-slate-400" : "text-slate-500")}><div className="w-4 h-0.5 bg-slate-400 rounded-full" /> Other</h4><div className="grid grid-cols-2 sm:grid-cols-3 gap-4">{other.map((a, i) => <Card key={i} album={a} idx={i} />)}</div></div>}
                                                        </>
                                                    );
                                                })()
                                            ) : (
                                                <div className="text-center py-10">
                                                    <Disc size={32} className="mx-auto text-slate-300 mb-3 opacity-50" />
                                                    <p className="text-sm text-slate-500 font-medium">No discography added yet.</p>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Edit Mode Discography Section */}
                                    {editMode && (
                                        <div className="space-y-6 pt-8 border-t border-dashed border-slate-200 dark:border-slate-800">
                                            <div className="flex items-center justify-between">
                                                <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2">
                                                    <Disc size={12} /> Discography
                                                </label>
                                                <button type="button" onClick={addAlbum} className="text-xs font-black uppercase tracking-widest text-brand-pink flex items-center gap-1 hover:underline">
                                                    <Plus size={12} /> Add Album
                                                </button>
                                            </div>

                                            {(formData.albums || []).map((album, idx) => (
                                                <div key={idx} className={cn("p-4 rounded-2xl border space-y-3", theme === 'dark' ? "bg-slate-900/40 border-white/10" : "bg-white border-slate-200")}>
                                                    <div className="flex justify-between items-center">
                                                        <h4 className="font-black text-xs uppercase tracking-widest text-brand-pink">Album #{idx + 1}</h4>
                                                        <button type="button" onClick={() => removeAlbum(idx)} className="text-red-500 hover:bg-red-500/10 p-1.5 rounded-lg"><Trash2 size={14} /></button>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-3">
                                                        <input placeholder="Album Title" value={album.title || ''} onChange={e => handleAlbumChange(idx, 'title', e.target.value)} className={cn("p-2 rounded-xl border bg-transparent outline-none text-xs font-bold", theme === 'dark' ? "border-white/10 text-white" : "border-slate-200 text-slate-900")} />
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                            <DateSelect label="Date" value={album.date || ''} onChange={val => handleAlbumChange(idx, 'date', val)} theme={theme} />
                                                            <div className="space-y-1.5">
                                                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">Cover URL</label>
                                                                <input placeholder="Cover URL" value={album.cover || ''} onChange={e => handleAlbumChange(idx, 'cover', e.target.value)} className={cn("w-full p-2 rounded-xl border bg-transparent outline-none text-xs font-bold", theme === 'dark' ? "border-white/10 text-white" : "border-slate-200 text-slate-900")} />
                                                            </div>
                                                        </div>
                                                        <input placeholder="YouTube Link" value={album.youtube || ''} onChange={e => handleAlbumChange(idx, 'youtube', e.target.value)} className={cn("p-2 rounded-xl border bg-transparent outline-none text-xs font-bold", theme === 'dark' ? "border-white/10 text-white" : "border-slate-200 text-slate-900")} />
                                                        <textarea
                                                            placeholder="Tracklist (one song per line)"
                                                            value={Array.isArray(album.tracks) ? album.tracks.join('\n') : (album.tracks || '')}
                                                            onChange={e => handleAlbumChange(idx, 'tracks', e.target.value.split('\n'))}
                                                            className={cn("w-full p-2 rounded-xl border bg-transparent outline-none text-xs font-bold min-h-[60px]", theme === 'dark' ? "border-white/10 text-white" : "border-slate-200 text-slate-900")}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Comments Tab Content */}
                                    {!editMode && activeTab === 'comments' && (
                                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                            <div className="flex gap-4">
                                                <div className={cn("w-10 h-10 rounded-full shrink-0 flex items-center justify-center", theme === 'dark' ? "bg-slate-800" : "bg-slate-100")}>
                                                    {user?.avatar ? (
                                                        <img src={convertDriveLink(user.avatar)} className="w-full h-full rounded-full object-cover" alt="" />
                                                    ) : (
                                                        <User size={20} className="text-slate-400" />
                                                    )}
                                                </div>
                                                <div className="flex-1 relative">
                                                    <textarea
                                                        value={newComment}
                                                        onChange={(e) => setNewComment(e.target.value)}
                                                        placeholder={user ? "Write a comment..." : "Please login to comment"}
                                                        disabled={!user}
                                                        className={cn(
                                                            "w-full rounded-2xl p-4 pr-12 text-sm font-medium resize-none focus:outline-none border-2 transition-all",
                                                            theme === 'dark' ? "bg-slate-800/50 border-white/5 focus:border-brand-pink text-white placeholder:text-slate-600" : "bg-slate-50 border-slate-100 focus:border-brand-pink text-slate-900"
                                                        )}
                                                        rows={3}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={handlePostComment}
                                                        disabled={!user || !newComment.trim()}
                                                        className="absolute bottom-4 right-4 p-2 rounded-xl bg-brand-pink text-white hover:scale-110 active:scale-90 transition-all disabled:opacity-50 disabled:hover:scale-100"
                                                    >
                                                        <Send size={16} />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="space-y-6">
                                                {loadingComments && rootComments.length === 0 ? (
                                                    Array.from({ length: 3 }).map((_, i) => (
                                                        <div key={i} className="flex gap-4 animate-pulse">
                                                            <div className={cn("w-10 h-10 rounded-full shrink-0", theme === 'dark' ? "bg-slate-800" : "bg-slate-200")} />
                                                            <div className="space-y-2 flex-1 py-1">
                                                                <div className={cn("h-3 w-24 rounded-full", theme === 'dark' ? "bg-slate-800" : "bg-slate-200")} />
                                                                <div className={cn("h-3 w-full rounded-full", theme === 'dark' ? "bg-slate-800" : "bg-slate-200")} />
                                                                <div className={cn("h-3 w-2/3 rounded-full", theme === 'dark' ? "bg-slate-800" : "bg-slate-200")} />
                                                            </div>
                                                        </div>
                                                    ))
                                                ) : rootComments.slice(0, visibleComments).map((comment) => (
                                                    <motion.div
                                                        key={comment.id}
                                                        initial={{ opacity: 0, y: 20 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ duration: 0.4, ease: "easeOut" }}
                                                        className="space-y-4"
                                                    >
                                                        <div className="flex gap-4 group items-start">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const u = (comment.username || '').toLowerCase().trim();
                                                                    if (!u) return;
                                                                    navigate(`/u/${u}`);
                                                                }}
                                                                className={cn(
                                                                    "w-10 h-10 rounded-full bg-gradient-to-tr from-brand-pink/20 to-brand-purple/20 p-0.5 shrink-0",
                                                                    !(comment.username || '').trim() && "pointer-events-none"
                                                                )}
                                                                title={comment.username ? `View @${comment.username}` : ''}
                                                            >
                                                                <img src={convertDriveLink(comment.avatar) || `https://ui-avatars.com/api/?name=${comment.user}&background=random`} className="w-full h-full rounded-full object-cover" alt="" />
                                                            </button>
                                                            <div className="space-y-1 flex-1">
                                                                <div className="flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            const u = (comment.username || '').toLowerCase().trim();
                                                                            if (!u) return;
                                                                            navigate(`/u/${u}`);
                                                                        }}
                                                                        className={cn(
                                                                            "text-xs font-black hover:underline",
                                                                            theme === 'dark' ? "text-white" : "text-slate-900",
                                                                            !(comment.username || '').trim() && "pointer-events-none"
                                                                        )}
                                                                    >
                                                                        {comment.user}
                                                                    </button>
                                                                    <span className="text-xs text-slate-500 font-bold">{getRelativeTime(comment.createdAt?.toMillis())}</span>
                                                                </div>
                                                                <p className={cn("text-sm leading-relaxed", theme === 'dark' ? "text-slate-300" : "text-slate-600")}>{renderWithMentions(comment.text, handleMentionClick)}</p>

                                                                {/* Action Buttons */}
                                                                <div className="flex items-center gap-4 pt-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                                                                        className="text-xs font-bold text-slate-400 hover:text-brand-pink transition-colors flex items-center gap-1"
                                                                    >
                                                                        <MessageSquare size={12} /> Reply
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleLikeComment(comment.id)}
                                                                        className={cn("text-xs font-bold flex items-center gap-1 transition-colors", comment.isLiked ? "text-brand-pink" : "text-slate-400 hover:text-brand-pink")}
                                                                    >
                                                                        <Heart size={12} className={cn(comment.isLiked && "fill-current")} /> {comment.likes || 0}
                                                                    </button>
                                                                    {(isAdmin || (user && (user.uid === comment.userId || user.id === comment.userId))) && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleDeleteComment(comment.id)}
                                                                            className="text-slate-400 hover:text-red-500 transition-colors"
                                                                            title="Delete Comment"
                                                                        >
                                                                            <Trash2 size={12} />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Reply Input */}
                                                        {replyingTo === comment.id && (
                                                            <div className="ml-14 flex gap-3 animate-in fade-in slide-in-from-top-2">
                                                                <input
                                                                    value={replyText}
                                                                    onChange={(e) => setReplyText(e.target.value)}
                                                                    placeholder={`Reply to ${comment.user}...`}
                                                                    className={cn(
                                                                        "flex-1 bg-transparent border-b py-2 text-xs focus:outline-none transition-colors",
                                                                        theme === 'dark' ? "border-white/10 focus:border-brand-pink text-white" : "border-slate-200 focus:border-brand-pink text-slate-900"
                                                                    )}
                                                                    autoFocus
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handlePostReply(comment.id)}
                                                                    disabled={!replyText.trim()}
                                                                    className="text-brand-pink disabled:opacity-50"
                                                                >
                                                                    <Send size={14} />
                                                                </button>
                                                            </div>
                                                        )}

                                                        {/* Replies List */}
                                                        {getReplies(comment.id).map(reply => (
                                                            <div key={reply.id} className="ml-14 flex gap-3 group/reply">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const u = (reply.username || '').toLowerCase().trim();
                                                                        if (!u) return;
                                                                        navigate(`/u/${u}`);
                                                                    }}
                                                                    className={cn(
                                                                        "w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0 overflow-hidden",
                                                                        !(reply.username || '').trim() && "pointer-events-none"
                                                                    )}
                                                                    title={reply.username ? `View @${reply.username}` : ''}
                                                                >
                                                                    <img src={convertDriveLink(reply.avatar) || `https://ui-avatars.com/api/?name=${reply.user}&background=random`} className="w-full h-full object-cover" alt="" />
                                                                </button>
                                                                <div className="flex-1">
                                                                    <div className="flex items-center gap-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                const u = (reply.username || '').toLowerCase().trim();
                                                                                if (!u) return;
                                                                                navigate(`/u/${u}`);
                                                                            }}
                                                                            className={cn(
                                                                                "text-[10px] font-black hover:underline",
                                                                                theme === 'dark' ? "text-white" : "text-slate-900",
                                                                                !(reply.username || '').trim() && "pointer-events-none"
                                                                            )}
                                                                        >
                                                                            {reply.user}
                                                                        </button>
                                                                        <span className="text-[9px] text-slate-500">{getRelativeTime(reply.createdAt?.toMillis())}</span>
                                                                    </div>
                                                                    <p className={cn("text-xs mt-0.5", theme === 'dark' ? "text-slate-400" : "text-slate-600")}>{renderWithMentions(reply.text, handleMentionClick)}</p>

                                                                    <div className="flex items-center gap-3 mt-1 opacity-0 group-hover/reply:opacity-100 transition-opacity">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleLikeComment(reply.id)}
                                                                            className={cn("text-[9px] font-bold flex items-center gap-1 transition-colors", reply.isLiked ? "text-brand-pink" : "text-slate-400 hover:text-brand-pink")}
                                                                        >
                                                                            <Heart size={10} className={cn(reply.isLiked && "fill-current")} /> {reply.likes || 0}
                                                                        </button>
                                                                        {(isAdmin || (user && (user.uid === reply.userId || user.id === reply.userId))) && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleDeleteComment(reply.id)}
                                                                                className="text-slate-400 hover:text-red-500 transition-colors"
                                                                                title="Delete Comment"
                                                                            >
                                                                                <Trash2 size={10} />
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </motion.div>
                                                ))}
                                            </div>
                                            {visibleComments < rootComments.length && (
                                                <button
                                                    type="button"
                                                    onClick={() => setVisibleComments(prev => prev + 5)}
                                                    className={cn(
                                                        "w-full py-4 rounded-2xl text-xs font-black uppercase tracking-widest transition-colors mt-4",
                                                        theme === 'dark'
                                                            ? "bg-slate-800/50 text-slate-400 hover:bg-slate-800 hover:text-white"
                                                            : "bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                    )}
                                                >
                                                    Load More Comments ({rootComments.length - visibleComments})
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {editMode && (
                                        <div className={cn(
                                            "sticky bottom-0 z-30 pt-6 pb-6 mt-8 flex justify-end gap-4 border-t backdrop-blur-xl -mx-6 md:-mx-10 px-6 md:px-10 transition-all duration-300",
                                            theme === 'dark'
                                                ? "border-white/5 bg-slate-900/90 shadow-[0_-20px_40px_-15px_rgba(0,0,0,0.5)]"
                                                : "border-slate-100 bg-white/90 shadow-[0_-20px_40px_-15px_rgba(0,0,0,0.1)]"
                                        )}>
                                            <button
                                                type="button"
                                                onClick={() => mode === 'create' ? onClose() : handleDiscard()}
                                                className={cn(
                                                    "px-6 md:px-8 py-3 rounded-2xl font-black uppercase text-[10px] md:text-xs tracking-[0.2em] transition-all active:scale-95 shadow-sm flex items-center gap-2",
                                                    theme === 'dark' ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                                                )}
                                            >
                                                {mode === 'create' ? <X size={16} /> : <RotateCcw size={16} />}
                                                {mode === 'create' ? 'Cancel' : 'Discard Changes'}
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={loadingHistory || isUploading}
                                                className="px-8 md:px-10 py-3 rounded-2xl bg-gradient-to-r from-brand-pink to-brand-purple text-white font-black uppercase text-[10px] md:text-xs tracking-[0.2em] hover:opacity-90 hover:scale-[1.02] transition-all flex items-center gap-3 shadow-xl shadow-brand-pink/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                {loadingHistory || isUploading ? <Loader2 size={18} className="animate-spin" /> : <Save size={20} />}
                                                {isUploading ? 'Uploading...' : 'Save Changes'}
                                            </button>
                                        </div>
                                    )}
                                </form>
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </motion.div>
            </div>

            {/* Album Detail Modal */}
            <AnimatePresence>
                {selectedAlbum && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setSelectedAlbum(null)}
                        className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
                    >
                        <motion.div
                            data-album-modal
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 20 }}
                            onClick={e => e.stopPropagation()}
                            className={cn("w-full max-w-2xl rounded-[32px] overflow-hidden flex flex-col shadow-2xl max-h-[80vh]", theme === 'dark' ? "bg-slate-900" : "bg-white")}
                        >
                            <div className="relative h-48 sm:h-64 shrink-0">
                                <img
                                    src={convertDriveLink(selectedAlbum.cover)}
                                    className="w-full h-full object-cover"
                                    alt={selectedAlbum.title}
                                    onError={(e) => { e.target.onerror = null; e.target.src = 'https://via.placeholder.com/500x500?text=No+Cover'; }}
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                                <button onClick={() => setSelectedAlbum(null)} className="absolute top-4 right-4 p-2 rounded-full bg-black/40 text-white hover:bg-black/60"><X size={20} /></button>
                                <div className="absolute bottom-6 left-6 right-6">
                                    <h3 className="text-2xl font-black text-white leading-tight mb-1">{selectedAlbum.title}</h3>
                                    <p className="text-xs font-bold text-brand-pink uppercase tracking-widest">{selectedAlbum.date}</p>
                                </div>
                            </div>

                            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                                <div className="space-y-4 mb-6">
                                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2"><ListMusic size={12} /> Tracklist</h4>
                                    <div className="space-y-1">
                                        {(selectedAlbum.tracks || []).map((track, i) => (
                                            <div key={i} className={cn("flex items-center gap-3 p-2 rounded-lg transition-colors", theme === 'dark' ? "hover:bg-white/5" : "hover:bg-slate-50")}>
                                                <span className="text-sm font-bold text-slate-500 w-5">{String(i + 1).padStart(2, '0')}</span>
                                                <span className={cn("font-bold text-xs", theme === 'dark' ? "text-slate-300" : "text-slate-700")}>{track}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {selectedAlbum.youtube && (
                                    <div className="mt-6 rounded-2xl overflow-hidden shadow-lg aspect-video bg-black relative">
                                        <iframe
                                            width="100%"
                                            height="100%"
                                            src={getYouTubeEmbedSrc(selectedAlbum.youtube) || ''}
                                            title="YouTube video player"
                                            frameBorder="0"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                            allowFullScreen
                                            className="absolute inset-0"
                                        />
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Featured Video Popup Player */}
            <VideoPopupModal
                video={activeVideo}
                videos={formData.videos || []}
                onSelectVideo={(v) => setActiveVideo(v)}
                onClose={() => setActiveVideo(null)}
            />

            {/* Award Detail Modal */}
            <AnimatePresence>
                {selectedAward && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setSelectedAward(null)}
                        className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 20 }}
                            onClick={e => e.stopPropagation()}
                            className={cn("w-full max-w-lg rounded-[32px] overflow-hidden flex flex-col shadow-2xl", theme === 'dark' ? "bg-slate-900" : "bg-white")}
                        >
                            <div className="relative aspect-video w-full bg-black">
                                <img
                                    src={convertDriveLink(selectedAward.image)}
                                    alt={selectedAward.award}
                                    className="w-full h-full object-contain"
                                    onError={(e) => { e.target.onerror = null; e.target.src = 'https://via.placeholder.com/500x300?text=No+Image'; }}
                                />
                                <button onClick={() => setSelectedAward(null)} className="absolute top-4 right-4 p-2 rounded-full bg-black/40 text-white hover:bg-black/60"><X size={20} /></button>
                            </div>
                            <div className="p-6">
                                <h3 className={cn("text-xl font-black leading-tight mb-1", theme === 'dark' ? "text-white" : "text-slate-900")}>{selectedAward.award}</h3>
                                <p className={cn("text-sm font-bold mb-4", theme === 'dark' ? "text-slate-400" : "text-slate-600")}>{selectedAward.show}</p>
                                <div className="flex items-center gap-2">
                                    <span className="px-3 py-1 rounded-lg bg-brand-pink/10 text-brand-pink text-xs font-black uppercase tracking-widest">
                                        {selectedAward.year}
                                    </span>
                                    <span className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold uppercase tracking-widest">
                                        {selectedAward.category}
                                    </span>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* History Modal */}
            <AnimatePresence>
                {showHistory && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
                        onClick={() => setShowHistory(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 20 }}
                            onClick={e => e.stopPropagation()}
                            className={cn("w-full max-w-lg rounded-[32px] overflow-hidden flex flex-col shadow-2xl max-h-[80vh]", theme === 'dark' ? "bg-slate-900" : "bg-white")}
                        >
                            <div className="p-6 border-b border-slate-200 dark:border-white/10 flex justify-between items-center">
                                <h3 className={cn("text-xl font-black", theme === 'dark' ? "text-white" : "text-slate-900")}>Edit History</h3>
                                <button onClick={() => setShowHistory(false)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10">
                                    <X size={20} className={theme === 'dark' ? "text-white" : "text-slate-900"} />
                                </button>
                            </div>
                            <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-4">
                                {loadingHistory ? (
                                    <div className="flex justify-center py-10"><Loader2 className="animate-spin text-brand-pink" /></div>
                                ) : historyLogs.length === 0 ? (
                                    <p className="text-center text-slate-500">No history found.</p>
                                ) : (
                                    historyLogs.map(log => (
                                        <div key={log.id} className={cn("p-4 rounded-2xl border", theme === 'dark' ? "border-white/5 bg-slate-800/50" : "border-slate-100 bg-slate-50")}>
                                            <div className="flex justify-between items-start mb-2">
                                                <span className={cn("text-xs font-black uppercase tracking-widest", theme === 'dark' ? "text-white" : "text-slate-900")}>
                                                    {log.action || 'Update'}
                                                </span>
                                                <span className="text-xs text-slate-500">
                                                    {log.createdAt ? new Date(log.createdAt.toMillis()).toLocaleString() : 'Unknown date'}
                                                </span>
                                            </div>
                                            <p className={cn("text-sm", theme === 'dark' ? "text-slate-400" : "text-slate-600")}>
                                                by <span className="font-bold">{log.userName || 'Unknown'}</span>
                                            </p>
                                            {log.changes && (
                                                <div className="mt-2 text-xs font-mono opacity-70">
                                                    {Object.keys(log.changes).join(', ')}
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <ConfirmationModal
                {...modalConfig}
                onClose={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
            />

        </AnimatePresence>,
        document.body
    );
}

function CountUp({ value }) {
    const ref = useRef(null);
    const prevValue = useRef(0);

    useEffect(() => {
        const node = ref.current;
        if (!node) return;

        const controls = animate(prevValue.current, value, {
            duration: 1.2,
            ease: [0.25, 0.1, 0.25, 1],
            onUpdate: (v) => {
                node.textContent = Math.round(v).toLocaleString();
            }
        });

        prevValue.current = value;
        return () => controls.stop();
    }, [value]);

    return <span ref={ref}>{Math.round(prevValue.current).toLocaleString()}</span>;
}

function calculateAge(dateString) {
    if (!dateString) return null;
    const today = new Date();
    const birthDate = new Date(dateString);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

function CompanySelect({ label, value, name, onChange, companies, editMode, theme, onClick, highlighted, hideWhenEmpty }) {
    const inList = companies.some(c => c.name === value);
    const selectValue = inList ? value : (value ? '__other__' : '');
    const showOtherInput = selectValue === '__other__';
    const displayName = value && companies.length
        ? (companies.find(c => (c.nameLower || (c.name || '').toLowerCase().trim()) === (value || '').toLowerCase().trim())?.name ?? value)
        : value;

    if (!editMode && hideWhenEmpty && !value) return null;
    const inputClass = cn("w-full rounded-2xl py-3 px-4 border-2 focus:outline-none transition-all text-sm font-bold", theme === 'dark' ? "bg-slate-800/50 border-white/5 focus:border-brand-pink text-white [&>option]:bg-slate-900" : "bg-slate-50 border-slate-100 focus:border-brand-pink text-slate-900 [&>option]:bg-white", highlighted && "border-brand-pink/50 bg-brand-pink/5");

    if (!editMode) {
        return (
            <div className={cn("group/detail p-2 rounded-xl transition-colors", highlighted && "bg-brand-pink/10 border border-brand-pink/20")}>
                <p className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2 mb-1.5 opacity-80">
                    <Building2 size={12} className="group-hover/detail:text-brand-pink transition-colors" />
                    {label}
                </p>
                <div className="flex items-center gap-3">
                    {onClick && value ? (
                        <button type="button" onClick={onClick} className={cn("font-black text-base md:text-lg transition-colors hover:text-brand-pink hover:underline text-left flex items-center gap-2 cursor-pointer", theme === 'dark' ? "text-slate-100" : "text-slate-900")}>
                            {displayName}
                            <Search size={16} className="opacity-0 group-hover/link:opacity-100 transition-opacity" />
                        </button>
                    ) : (
                        <div className={cn("font-black text-base md:text-lg", theme === 'dark' ? "text-slate-100" : "text-slate-900")}>{displayName || '-'}</div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2">
                <Building2 size={12} />
                {label}
            </label>
            <select
                value={selectValue}
                onChange={e => {
                    const v = e.target.value;
                    onChange({ target: { name, value: v === '__other__' ? '__other__' : v } });
                }}
                className={inputClass}
            >
                <option value="">None</option>
                {companies.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                <option value="__other__">Other (type manually)</option>
            </select>
            {showOtherInput && (
                <input
                    name={name}
                    value={value === '__other__' ? '' : (value || '')}
                    onChange={onChange}
                    className={inputClass}
                    placeholder="e.g. YG Entertainment"
                />
            )}
        </div>
    );
}

function DetailItem({ icon: Icon, label, value, editMode, onChange, name, type = "text", theme, onAction, onClick, highlighted, disableHoverEffect, hideWhenEmpty }) {
    if (editMode) {
        return (
            <div className="space-y-2">
                <label className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2">
                    <Icon size={12} />
                    {label}
                </label>
                <input
                    type={type}
                    name={name}
                    value={value || ''}
                    onChange={onChange}
                    className={cn("w-full rounded-2xl py-3 px-4 transition-all duration-300 focus:outline-none border-2 text-sm font-bold", theme === 'dark' ? "bg-slate-800/50 text-white border-white/5 focus:border-brand-pink" : "bg-slate-50 text-slate-900 border-slate-100 focus:border-brand-pink", highlighted && "border-brand-pink/50 bg-brand-pink/5")}
                />
            </div>
        );
    }

    if (hideWhenEmpty && !value) return null;

    return (
        <div className={cn("group/detail p-2 rounded-xl transition-colors", highlighted && "bg-brand-pink/10 border border-brand-pink/20")}>
            <p className="text-xs text-slate-500 uppercase font-black tracking-[0.2em] flex items-center gap-2 mb-1.5 opacity-80">
                <Icon size={12} className="group-hover/detail:text-brand-pink transition-colors" />
                {label}
            </p>
            <div className="flex items-center gap-3">
                {onClick && !editMode ? (
                    <button
                        type="button"
                        onClick={onClick}
                        className={cn(
                            "font-black text-base md:text-lg transition-colors hover:text-brand-pink hover:underline text-left flex items-center gap-2 group/link cursor-pointer",
                            theme === 'dark' ? "text-slate-100" : "text-slate-900"
                        )}
                        title="Click to search"
                    >
                        {value || '-'}
                        <Search size={16} className="opacity-0 group-hover/link:opacity-100 transition-opacity" />
                    </button>
                ) : (
                    <div className={cn(
                        "font-black text-base md:text-lg transition-colors",
                        !disableHoverEffect && "group-hover/detail:text-brand-pink",
                        theme === 'dark' ? "text-slate-100" : "text-slate-900"
                    )}>
                        {value || '-'}
                    </div>
                )}
                {onAction && value && (
                    <button
                        type="button"
                        onClick={onAction}
                        className={cn(
                            "p-1.5 rounded-lg transition-all active:scale-90",
                            theme === 'dark' ? "text-slate-400 hover:text-brand-pink hover:bg-white/5" : "text-slate-400 hover:text-brand-pink hover:bg-slate-100"
                        )}
                        title="Listen Pronunciation"
                    >
                        <Volume2 size={16} />
                    </button>
                )}
            </div>
        </div>
    );
}

function Tracklist({ tracks, theme }) {
    return (
        <div>
            <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2 mb-4"><ListMusic size={14} /> Tracklist</h4>
            <div className="space-y-2">
                {(tracks || []).map((track, i) => (
                    <div key={i} className={cn("flex items-center gap-4 p-3 rounded-xl transition-colors", theme === 'dark' ? "hover:bg-white/5" : "hover:bg-slate-50")}>
                        <span className="text-sm font-bold text-slate-500 w-6 text-center">{String(i + 1).padStart(2, '0')}</span>
                        <span className={cn("font-bold text-sm", theme === 'dark' ? "text-slate-300" : "text-slate-700")}>{track}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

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

function renderWithMentions(text, onMentionClick) {
    if (!text) return null;
    const parts = text.split(/(@[a-zA-Z0-9_]+)/g);
    return parts.map((part, index) => {
        if (part.startsWith('@')) {
            return (
                <span
                    key={index}
                    onClick={(e) => { e.stopPropagation(); onMentionClick && onMentionClick(part); }}
                    className="text-brand-pink font-bold cursor-pointer hover:underline"
                >
                    {part}
                </span>
            );
        }
        return part;
    });
}
