import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from '../context/LanguageContext';
import { User, Globe, Save, ArrowLeft, CheckCircle2, Mail, Lock, Info, Loader2, Trash2, Upload, RotateCcw, Settings, Facebook, Youtube, Instagram, Star, Music } from 'lucide-react';
import { cn, restorePageScroll } from '../lib/utils';
import { convertDriveLink } from '../lib/storage';
import { uploadImage, deleteImage, validateFile, compressImage } from '../lib/upload';
import { useToast } from './Toast';
import { BackgroundShapes } from './BackgroundShapes';
import { IdolCard } from './IdolCard';

const XIcon = ({ size = 24, className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="0" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
);

const TiktokIcon = ({ size = 24, className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="0" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
);

export const ProfilePage = ({ onBack, idols = [], groups = [], onSelectIdol, onFavoriteIdol, onEditIdol }) => {
    const { user, updateUser, changeEmail } = useAuth();
    const { theme } = useTheme();
    const t = useTranslation();
    const toast = useToast();
    const [formData, setFormData] = useState({
        name: user?.name || '',
        avatar: user?.avatar || '',
        email: user?.email || '',
        bio: user?.bio || '',
        facebook: user?.facebook || '',
        twitter: user?.twitter || '',
        instagram: user?.instagram || '',
        tiktok: user?.tiktok || '',
        youtube: user?.youtube || ''
    });

    // Sync formData when user data is loaded or changed in Firestore
    React.useEffect(() => {
        if (user) {
            setFormData({
                name: user.name || '',
                avatar: user.avatar || '',
                email: user.email || '',
                bio: user.bio || '',
                facebook: user.facebook || '',
                twitter: user.twitter || '',
                instagram: user.instagram || '',
                tiktok: user.tiktok || '',
                youtube: user.youtube || ''
            });
        }
    }, [user]);
    const [activeTab, setActiveTab] = useState('profile');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const fileInputRef = useRef(null);

    // Change email states
    const [showChangeEmail, setShowChangeEmail] = useState(false);
    const [newEmail, setNewEmail] = useState('');
    const [currentPasswordForEmail, setCurrentPasswordForEmail] = useState('');
    const [changingEmail, setChangingEmail] = useState(false);

    const handleChangeEmail = async () => {
        setChangingEmail(true);
        try {
            await changeEmail(newEmail, currentPasswordForEmail);
            toast.success('ส่งลิงก์ยืนยันไปยังอีเมลใหม่แล้ว กรุณาตรวจสอบกล่องจดหมายเพื่อยืนยันการเปลี่ยนอีเมล');
            setNewEmail('');
            setCurrentPasswordForEmail('');
            setShowChangeEmail(false);
        } catch (err) {
            if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
                toast.error('รหัสผ่านปัจจุบันไม่ถูกต้อง');
            } else if (err.code === 'auth/email-already-in-use') {
                toast.error('อีเมลนี้ถูกใช้งานแล้ว');
            } else if (err.code === 'auth/requires-recent-login') {
                toast.error('กรุณาเข้าสู่ระบบใหม่อีกครั้งก่อนเปลี่ยนอีเมล');
            } else {
                toast.error(err.message || 'เปลี่ยนอีเมลไม่สำเร็จ');
            }
        } finally {
            setChangingEmail(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setSuccess(false);
        try {
            const { email: _ignoredEmail, ...safeData } = formData;
            await updateUser(safeData);
            setSuccess(true);
            setTimeout(() => setSuccess(false), 3000);
        } catch (err) {
            console.error('Update failed:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            validateFile(file, 5);
        } catch (error) {
            toast.error(error.message);
            return;
        }

        setIsUploading(true);
        try {
            const compressedFile = await compressImage(file);
            const url = await uploadImage(compressedFile, 'avatars', (progress) => setUploadProgress(progress));
            setFormData(prev => ({ ...prev, avatar: url }));
        } catch (error) {
            console.error("Upload failed", error);
            toast.error(error?.message || "Failed to upload image");
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
            restorePageScroll();
        }
    };

    return (
        <div className="container mx-auto px-4 py-8 min-h-screen max-w-6xl">
            <BackgroundShapes image={user?.avatar} />

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-10">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className={cn(
                            "p-3 rounded-2xl transition-all active:scale-95 shadow-sm border",
                            theme === 'dark'
                                ? "bg-slate-800 border-white/5 hover:bg-slate-700 text-white"
                                : "bg-white border-slate-100 hover:bg-slate-50 text-slate-900"
                        )}
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className={cn(
                            "text-2xl md:text-4xl font-black tracking-tight flex items-center gap-3",
                            theme === 'dark' ? "text-white" : "text-slate-900"
                        )}>
                            <Settings className="text-brand-pink" size={32} />
                            Profile Settings
                        </h1>
                        <p className={cn(
                            "text-sm font-medium mt-1",
                            theme === 'dark' ? "text-slate-400" : "text-slate-500"
                        )}>
                            Customize your presence in the K-Pop Universe
                        </p>

                        {/* Tabs */}
                        <div className="flex gap-2 mt-6">
                            <button
                                type="button"
                                onClick={() => setActiveTab('profile')}
                                className={cn(
                                    "px-4 py-2 rounded-xl text-sm font-black uppercase tracking-wider transition-all",
                                    activeTab === 'profile'
                                        ? "bg-brand-pink text-white shadow-lg shadow-brand-pink/20"
                                        : theme === 'dark'
                                            ? "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white border border-white/5"
                                            : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 border border-slate-200"
                                )}
                            >
                                <Settings size={14} className="inline mr-2" />
                                Profile
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('idolFav')}
                                className={cn(
                                    "px-4 py-2 rounded-xl text-sm font-black uppercase tracking-wider transition-all flex items-center gap-2",
                                    activeTab === 'idolFav'
                                        ? "bg-brand-pink text-white shadow-lg shadow-brand-pink/20"
                                        : theme === 'dark'
                                            ? "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white border border-white/5"
                                            : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 border border-slate-200"
                                )}
                            >
                                <Star size={14} />
                                Idol Fav
                            </button>
                        </div>

                        <div className="flex items-center gap-2 mt-4">
                            {formData.facebook && (
                                <a href={formData.facebook} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-[#1877F2] text-white" : "bg-slate-100 hover:bg-[#1877F2] text-slate-600 hover:text-white")}>
                                    <Facebook size={16} />
                                </a>
                            )}
                            {formData.instagram && (
                                <a href={formData.instagram} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-[#E4405F] text-white" : "bg-slate-100 hover:bg-[#E4405F] text-slate-600 hover:text-white")}>
                                    <Instagram size={16} />
                                </a>
                            )}
                            {formData.twitter && (
                                <a href={formData.twitter} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-[#1DA1F2] text-white" : "bg-slate-100 hover:bg-[#1DA1F2] text-slate-600 hover:text-white")}>
                                    <XIcon size={16} />
                                </a>
                            )}
                            {formData.tiktok && (
                                <a href={formData.tiktok} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-white hover:text-black text-white" : "bg-slate-100 hover:bg-black hover:text-white text-slate-600")}>
                                    <TiktokIcon size={16} />
                                </a>
                            )}
                            {formData.youtube && (
                                <a href={formData.youtube} target="_blank" rel="noopener noreferrer" className={cn("p-2 rounded-full transition-all hover:scale-110", theme === 'dark' ? "bg-white/10 hover:bg-[#FF0000] text-white" : "bg-slate-100 hover:bg-[#FF0000] text-slate-600 hover:text-white")}>
                                    <Youtube size={16} />
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className={cn(
                "rounded-[40px] border p-8 md:p-10",
                theme === 'dark' ? 'bg-slate-900/40 border-white/10' : 'bg-white border-slate-200'
            )}>
                {activeTab === 'idolFav' ? (
                    /* Idol Fav Tab */
                    <div>
                        <h3 className={cn(
                            "text-xs font-black uppercase tracking-[0.25em] mb-6 flex items-center gap-2",
                            theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
                        )}>
                            <Star size={16} className="text-yellow-500" />
                            Favorite Idols
                        </h3>
                        {(idols.filter(i => i.isFavorite)).length === 0 ? (
                            <div className={cn(
                                "text-center py-16 rounded-2xl border",
                                theme === 'dark' ? 'border-white/5 bg-slate-950/30' : 'border-slate-200 bg-slate-50'
                            )}>
                                <Star size={40} className={cn("mx-auto mb-4", theme === 'dark' ? "text-slate-600" : "text-slate-300")} />
                                <p className={cn("font-bold", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>No favorite idols yet</p>
                                <p className={cn("text-sm mt-1", theme === 'dark' ? "text-slate-600" : "text-slate-500")}>Click the star on any idol to add them here</p>
                            </div>
                        ) : (
                            <div className="grid gap-6 md:gap-8" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))' }}>
                                {idols.filter(i => i.isFavorite).map(idol => (
                                    <IdolCard
                                        key={idol.id}
                                        idol={idol}
                                        groups={groups}
                                        onClick={onSelectIdol}
                                        onLike={onFavoriteIdol}
                                        onEdit={onEditIdol}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                <form onSubmit={handleSubmit} className="space-y-8">
                    {/* Avatar Section */}
                    <div className="flex flex-col md:flex-row gap-8 items-start">
                        {/* Avatar Preview */}
                        <div className="flex flex-col items-center gap-4 md:w-72 w-full">
                            <div className="relative group">
                                <div className="absolute inset-0 bg-linear-to-tr from-brand-pink to-brand-purple rounded-full blur-xl opacity-20 group-hover:opacity-40 transition-opacity" />
                                {formData.avatar ? (
                                    <img
                                        src={convertDriveLink(formData.avatar)}
                                        alt="Avatar"
                                        className={cn(
                                            "w-40 h-40 rounded-full border-4 object-cover shadow-2xl relative z-10 transition-transform duration-500 group-hover:scale-105",
                                            theme === 'dark' ? "border-slate-800" : "border-white"
                                        )}
                                        onError={(e) => {
                                            e.target.onerror = null;
                                            e.target.src = '';
                                        }}
                                    />
                                ) : (
                                    <div className={cn(
                                        "w-40 h-40 rounded-full border-4 flex items-center justify-center shadow-2xl relative z-10 transition-transform duration-500 group-hover:scale-105",
                                        theme === 'dark' ? "border-slate-800 bg-slate-800 text-slate-500" : "border-white bg-slate-100 text-slate-400"
                                    )}>
                                        <User size={64} />
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-2 justify-center">
                                {formData.avatar && (
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, avatar: '' }))}
                                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors text-xs font-black uppercase tracking-widest border border-red-500/20"
                                    >
                                        <Trash2 size={14} />
                                        {t('profile.remove')}
                                    </button>
                                )}
                                {formData.avatar !== (user?.avatar || '') && (
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, avatar: user?.avatar || '' }))}
                                        className={cn("flex items-center gap-2 px-4 py-2 rounded-xl transition-colors text-xs font-black uppercase tracking-widest border", theme === 'dark' ? "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white border-white/10" : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 border-slate-200")}
                                    >
                                        <RotateCcw size={14} />
                                        {t('profile.reset')}
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Avatar URL Input */}
                        <div className="flex-1 space-y-6">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className={cn("text-xs uppercase font-black tracking-[0.2em] flex items-center gap-2", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>
                                        <Globe size={14} /> {t('profile.avatarImage')}
                                    </label>
                                    <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*" />
                                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading} className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all border",
                                        theme === 'dark'
                                            ? "bg-brand-pink/10 text-brand-pink hover:bg-brand-pink/20 border-brand-pink/20"
                                            : "bg-brand-pink/5 text-brand-pink hover:bg-brand-pink/10 border-brand-pink/20",
                                        isUploading && "opacity-50 cursor-not-allowed"
                                    )}>
                                        {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                        {isUploading ? `${Math.round(uploadProgress)}%` : t('profile.upload')}
                                    </button>
                                </div>
                                <input
                                    value={formData.avatar}
                                    onChange={e => setFormData(prev => ({ ...prev, avatar: e.target.value }))}
                                    className={cn(
                                        "w-full rounded-2xl py-3 px-4 focus:outline-none border-2 transition-all text-sm font-medium",
                                        theme === 'dark'
                                            ? "bg-slate-950/30 border-white/10 focus:border-brand-pink text-white"
                                            : "bg-slate-50 border-slate-200 focus:border-brand-pink text-slate-900"
                                    )}
                                    placeholder="https://example.com/image.jpg or upload a file"
                                />
                            </div>

                            <p className={cn("text-xs", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>
                                {t('profile.uploadHint')}
                            </p>
                        </div>
                    </div>

                    {/* Divider */}
                    <div className={cn('h-px', theme === 'dark' ? 'bg-white/5' : 'bg-slate-200')} />

                    {/* Profile Information */}
                    <div>
                        <h3 className={cn(
                            'text-xs font-black uppercase tracking-[0.25em] mb-6',
                            theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
                        )}>
                            {t('profile.profileInfo')}
                        </h3>

                        <div className="grid gap-6 md:grid-cols-2">
                            <InputGroup
                                icon={User}
                                label={t('profile.displayName')}
                                name="name"
                                value={formData.name}
                                onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                theme={theme}
                                placeholder="e.g. K-Pop Fan #1"
                            />

                            <div className="space-y-2">
                                <label className={cn("text-xs uppercase font-black tracking-[0.2em] flex items-center justify-between gap-2", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>
                                    <span className="flex items-center gap-2"><Mail size={14} /> {t('profile.emailAddress')}</span>
                                    <button
                                        type="button"
                                        onClick={() => setShowChangeEmail(prev => !prev)}
                                        className="text-[11px] font-bold text-brand-pink hover:underline normal-case tracking-normal"
                                    >
                                        {showChangeEmail ? t('common.cancel') : t('profile.changeEmail')}
                                    </button>
                                </label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    readOnly
                                    className={cn(
                                        "w-full rounded-2xl p-4 border-2 text-sm font-bold opacity-75 cursor-not-allowed",
                                        theme === 'dark'
                                            ? "bg-slate-950/30 border-white/10 text-slate-300"
                                            : "bg-slate-100 border-slate-200 text-slate-600"
                                    )}
                                />
                            </div>

                            {showChangeEmail && (
                                <div className={cn(
                                    "md:col-span-2 p-5 rounded-2xl border space-y-4",
                                    theme === 'dark' ? "bg-slate-950/40 border-brand-pink/30" : "bg-pink-50/40 border-brand-pink/20"
                                )}>
                                    <div>
                                        <p className="text-xs font-black uppercase tracking-widest text-brand-pink">{t('profile.changeEmailTitle')}</p>
                                        <p className={cn("text-xs mt-1", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                                            {t('profile.changeEmailHint')}
                                        </p>
                                    </div>
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('profile.newEmail')}</label>
                                            <input
                                                type="email"
                                                value={newEmail}
                                                onChange={e => setNewEmail(e.target.value)}
                                                placeholder="new@email.com"
                                                className={cn(
                                                    "w-full rounded-xl p-3 border text-sm font-medium focus:outline-none focus:border-brand-pink",
                                                    theme === 'dark' ? "bg-slate-900 border-white/10 text-white" : "bg-white border-slate-200 text-slate-900"
                                                )}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                                <Lock size={12} /> {t('profile.currentPassword')}
                                            </label>
                                            <input
                                                type="password"
                                                value={currentPasswordForEmail}
                                                onChange={e => setCurrentPasswordForEmail(e.target.value)}
                                                placeholder="••••••••"
                                                className={cn(
                                                    "w-full rounded-xl p-3 border text-sm font-medium focus:outline-none focus:border-brand-pink",
                                                    theme === 'dark' ? "bg-slate-900 border-white/10 text-white" : "bg-white border-slate-200 text-slate-900"
                                                )}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowChangeEmail(false);
                                                setNewEmail('');
                                                setCurrentPasswordForEmail('');
                                            }}
                                            className={cn("px-4 py-2 rounded-xl text-xs font-bold border", theme === 'dark' ? "border-white/10 text-slate-300 hover:bg-white/5" : "border-slate-200 text-slate-600 hover:bg-slate-100")}
                                        >
                                            {t('common.cancel')}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={changingEmail || !newEmail.trim() || !currentPasswordForEmail}
                                            onClick={handleChangeEmail}
                                            className="px-4 py-2 rounded-xl bg-brand-pink text-white text-xs font-bold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                        >
                                            {changingEmail && <Loader2 size={14} className="animate-spin" />}
                                            {t('profile.sendVerification')}
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="md:col-span-2 space-y-3">
                                <label className={cn("text-xs uppercase font-black tracking-[0.2em] flex items-center gap-2", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>
                                    <Info size={14} />
                                    {t('profile.personalBio')}
                                </label>
                                <textarea
                                    value={formData.bio}
                                    onChange={e => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                                    className={cn(
                                        "w-full rounded-2xl p-4 focus:outline-none border-2 transition-all text-sm font-medium h-32 resize-none",
                                        theme === 'dark'
                                            ? "bg-slate-950/30 border-white/10 focus:border-brand-pink text-white"
                                            : "bg-slate-50 border-slate-200 focus:border-brand-pink text-slate-900"
                                    )}
                                    placeholder="Tell the world about your journey with K-Pop..."
                                />
                            </div>
                        </div>
                    </div>

                    {/* Divider */}
                    <div className={cn('h-px', theme === 'dark' ? 'bg-white/5' : 'bg-slate-200')} />

                    {/* Social Media */}
                    <div>
                        <h3 className={cn(
                            'text-xs font-black uppercase tracking-[0.25em] mb-6',
                            theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
                        )}>
                            {t('profile.socialMedia')}
                        </h3>

                        <div className="grid gap-6 md:grid-cols-2">
                            <InputGroup
                                icon={Facebook}
                                label="Facebook"
                                name="facebook"
                                value={formData.facebook}
                                onChange={e => setFormData(prev => ({ ...prev, facebook: e.target.value }))}
                                theme={theme}
                                placeholder="https://facebook.com/..."
                            />
                            <InputGroup
                                icon={Instagram}
                                label="Instagram"
                                name="instagram"
                                value={formData.instagram}
                                onChange={e => setFormData(prev => ({ ...prev, instagram: e.target.value }))}
                                theme={theme}
                                placeholder="https://instagram.com/..."
                            />
                            <InputGroup
                                icon={XIcon}
                                label="X (Twitter)"
                                name="twitter"
                                value={formData.twitter}
                                onChange={e => setFormData(prev => ({ ...prev, twitter: e.target.value }))}
                                theme={theme}
                                placeholder="https://x.com/..."
                            />
                            <InputGroup
                                icon={TiktokIcon}
                                label="TikTok"
                                name="tiktok"
                                value={formData.tiktok}
                                onChange={e => setFormData(prev => ({ ...prev, tiktok: e.target.value }))}
                                theme={theme}
                                placeholder="https://tiktok.com/@..."
                            />
                            <InputGroup
                                icon={Youtube}
                                label="YouTube"
                                name="youtube"
                                value={formData.youtube}
                                onChange={e => setFormData(prev => ({ ...prev, youtube: e.target.value }))}
                                theme={theme}
                                placeholder="https://youtube.com/..."
                            />
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div className="flex flex-col items-center gap-4 pt-4">
                        <div className="flex gap-3 w-full md:w-auto">
                            <button
                                type="submit"
                                disabled={loading}
                                className={cn(
                                    "flex-1 md:flex-initial px-12 py-3 rounded-2xl font-black uppercase text-xs tracking-[0.15em] text-white shadow-lg transition-all flex items-center gap-3 justify-center overflow-hidden relative group active:scale-95",
                                    "bg-brand-pink hover:bg-brand-pink/90",
                                    loading && "opacity-70 cursor-not-allowed"
                                )}
                            >
                                {loading ? (
                                    <Loader2 className="animate-spin" size={18} />
                                ) : (
                                    <>
                                        <Save size={18} />
                                        <span>Save Changes</span>
                                    </>
                                )}
                            </button>
                        </div>

                        <AnimatePresence>
                            {success && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    className="flex items-center gap-2 text-green-500 font-black uppercase text-xs tracking-widest px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/20"
                                >
                                    <CheckCircle2 size={16} />
                                    <span>Profile Updated Successfully!</span>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </form>
                )}
            </div>

        </div>
    );
};

function InputGroup({ icon: Icon, label, value, onChange, theme, placeholder, type = "text" }) {
    return (
        <div className="space-y-3">
            <label className={cn("text-xs uppercase font-black tracking-[0.2em] flex items-center gap-2", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>
                <Icon size={14} />
                {label}
            </label>
            <input
                type={type}
                required
                value={value}
                onChange={onChange}
                className={cn(
                    "w-full rounded-2xl py-3 px-4 focus:outline-none border-2 transition-all text-sm font-medium",
                    theme === 'dark'
                        ? "bg-slate-950/30 border-white/10 focus:border-brand-pink text-white"
                        : "bg-slate-50 border-slate-200 focus:border-brand-pink text-slate-900"
                )}
                placeholder={placeholder}
            />
        </div>
    );
}
