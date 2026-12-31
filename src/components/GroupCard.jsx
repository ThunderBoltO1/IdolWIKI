import React, { useState, useEffect, useRef } from 'react';
import { motion, useAnimation } from 'framer-motion';
import { Users, Star, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Highlight } from './Highlight';
import { convertDriveLink } from '../lib/storage';

function usePrevious(value) {
    const ref = useRef();
    useEffect(() => { ref.current = value; });
    return ref.current;
}

export const GroupCard = React.memo(function GroupCard({ group, onClick, onFavorite, searchTerm }) {
    const { theme } = useTheme();
    const { user } = useAuth();
    const [imageLoaded, setImageLoaded] = useState(false);
    const [imageError, setImageError] = useState(false);
    const controls = useAnimation();
    const prevIsFavorite = usePrevious(group.isFavorite);

    useEffect(() => {
        if (group.isFavorite && !prevIsFavorite) {
            controls.start({
                scale: [1, 1.35, 1.1],
                rotate: [0, -8, 8, 0],
                transition: { duration: 0.4, ease: "easeOut" }
            });
        }
    }, [group.isFavorite, prevIsFavorite, controls]);

    const isInactive = ['inactive', 'disbanded'].includes(group.status?.toLowerCase());
    const imgSrc = convertDriveLink(group.coverImage || group.image, 800);

    return (
        <motion.div
            role="button"
            tabIndex={0}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            onClick={onClick}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onClick();
                }
            }}
            className={cn(
                // ใช้ aspect-[4/3] เพื่อให้รูปวงแนวนอนแสดงสมาชิกครบ ไม่โดนซูมจนล้นขอบการ์ด
                "@container group relative aspect-[4/3] rounded-[24px] @xs:rounded-[32px] @md:rounded-[40px] overflow-hidden cursor-pointer transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1 will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink",
                theme === 'dark' ? "bg-slate-900 shadow-[0_18px_36px_-14px_rgba(0,0,0,0.65)]" : "bg-white shadow-lg shadow-slate-200/80",
                !imageLoaded && !imageError && "animate-pulse"
            )}
        >
            {/* Top-left badges */}
            <div className="absolute top-3 left-3 @xs:top-4 @xs:left-4 z-20 flex flex-col gap-1.5 items-start">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 border border-white/10 text-white text-[9px] @xs:text-[10px] font-black uppercase tracking-widest shadow-md">
                    <Users size={12} className="text-brand-pink shrink-0" />
                    <span>Group</span>
                </div>
                {isInactive && (
                    <div className="overflow-hidden ring-1 ring-white/20 rounded-lg shadow-lg skew-x-[-10deg]">
                        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-black/75 text-white border-l-3 border-amber-400">
                            <span className="relative flex h-1.5 w-1.5 shrink-0">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500"></span>
                            </span>
                            <span className="text-[9px] font-black uppercase tracking-[0.18em] leading-none text-amber-200 italic">
                                {group.status}
                            </span>
                        </div>
                    </div>
                )}
            </div>

            {user && (
                <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={(e) => {
                        e.stopPropagation();
                        onFavorite();
                    }}
                    className="absolute top-3 right-3 @xs:top-4 @xs:right-4 z-20 p-2 @xs:p-2.5 rounded-full bg-black/60 border border-white/10 text-white hover:text-yellow-400 hover:border-yellow-400/30 transition-colors"
                    title={group.isFavorite ? "Unfavorite Group" : "Favorite Group"}
                >
                    <motion.div animate={controls}>
                        <Star className={cn("w-4 h-4 @xs:w-[18px] @xs:h-[18px] transition-colors duration-200", group.isFavorite && "fill-yellow-400 text-yellow-400")} />
                    </motion.div>
                </motion.button>
            )}

            {/* Main Image — fit cleanly inside card */}
            {imgSrc && !imageError ? (
                <motion.img
                    initial={{ opacity: 0 }}
                    animate={{ opacity: imageLoaded ? 1 : 0 }}
                    transition={{ duration: 0.4 }}
                    src={imgSrc}
                    alt={group.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    style={(() => {
                        const pos = group.coverImagePosition || group.imagePosition;
                        const x = pos?.x ?? 50;
                        const y = pos?.y ?? 30;
                        const rawScale = Number(group.coverImageScale ?? group.imageScale ?? 1);
                        const scale = Number.isFinite(rawScale) ? Math.min(Math.max(rawScale, 1), 1.6) : 1;
                        const fit = group.coverImageFit ?? group.imageFit ?? 'cover';
                        const styles = { objectFit: fit, objectPosition: `${x}% ${y}%` };
                        if (scale !== 1) {
                            styles.transform = `scale(${scale})`;
                            styles.transformOrigin = `${x}% ${y}%`;
                        }
                        return styles;
                    })()}
                    loading="lazy"
                    decoding="async"
                    onLoad={() => setImageLoaded(true)}
                    onError={() => {
                        setImageError(true);
                        setImageLoaded(true);
                    }}
                />
            ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-slate-500">
                    <Users size={40} className="opacity-40" />
                </div>
            )}

            {/* Gradient Overlay */}
            <div className={cn(
                "absolute inset-0 bg-gradient-to-t transition-opacity duration-500",
                theme === 'dark'
                    ? "from-slate-950/95 via-slate-950/35 to-transparent opacity-90 group-hover:opacity-75"
                    : "from-black/85 via-black/25 to-transparent opacity-85 group-hover:opacity-70"
            )} />

            {/* Content — fluidly sized with container queries */}
            <div className="absolute inset-0 p-3.5 @xs:p-5 @sm:p-6 flex flex-col justify-end z-10">
                <div className="space-y-1 transition-transform duration-300 ease-out group-hover:-translate-y-1">
                    <p className="text-brand-pink font-black text-[9px] @xs:text-[10px] @sm:text-xs tracking-[0.2em] uppercase truncate">
                        <Highlight text={group.company} highlight={searchTerm} />
                    </p>
                    <h3
                        className="font-black text-white group-hover:text-brand-pink transition-colors tracking-tight leading-[1.1] line-clamp-2 break-words"
                        style={{ fontSize: 'clamp(1rem, 10cqi, 1.9rem)' }}
                    >
                        <Highlight text={group.name} highlight={searchTerm} />
                    </h3>
                    {group.koreanName && (
                        <p className="text-slate-300 font-bold tracking-wider text-[10px] @xs:text-xs uppercase opacity-80 truncate">
                            {group.koreanName}
                        </p>
                    )}
                </div>

                {/* Hover footer row — GPU transform/opacity only (no max-height reflow) */}
                <div className="mt-2.5 flex items-center justify-between gap-2 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 transition-[transform,opacity] duration-200 ease-out">
                    <div className="flex items-center gap-1.5 text-[10px] @xs:text-xs text-white font-black uppercase tracking-wider bg-black/55 px-2.5 py-1.5 rounded-xl border border-white/20 whitespace-nowrap">
                        <Users size={12} className="text-brand-pink shrink-0" />
                        <span>{(group.members || []).length} Members</span>
                    </div>
                    <div className="p-2 @xs:p-2.5 rounded-full bg-brand-pink text-white shadow-lg shadow-brand-pink/40 shrink-0">
                        <ChevronRight className="w-4 h-4 @xs:w-5 @xs:h-5" />
                    </div>
                </div>
            </div>

            {/* Border accent matching card radius */}
            <div className={cn(
                "absolute inset-0 border-[1.5px] rounded-[24px] @xs:rounded-[32px] @md:rounded-[40px] pointer-events-none transition-colors duration-300",
                theme === 'dark'
                    ? "border-white/5 group-hover:border-white/20"
                    : "border-black/5 group-hover:border-black/10"
            )} />
        </motion.div>
    );
});