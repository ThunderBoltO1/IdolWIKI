import React, { useState, useEffect, useRef } from 'react';
import { motion, useAnimation } from 'framer-motion';
import { Music, Users, Star, ChevronRight, Edit2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { convertDriveLink } from '../lib/storage';
import { Highlight } from './Highlight';

function usePrevious(value) {
    const ref = useRef();
    useEffect(() => { ref.current = value; });
    return ref.current;
}

export const IdolCard = React.memo(function IdolCard({ idol, onLike, onClick, onEdit, searchTerm, groups = [] }) {
    const { theme } = useTheme();
    const { user } = useAuth();
    const [imageLoaded, setImageLoaded] = useState(false);
    const [imageError, setImageError] = useState(false);
    const controls = useAnimation();
    const prevIsFavorite = usePrevious(idol.isFavorite);

    useEffect(() => {
        if (idol.isFavorite && !prevIsFavorite) {
            controls.start({
                scale: [1, 1.35, 1.1],
                rotate: [0, -8, 8, 0],
                transition: { duration: 0.4, ease: "easeOut" }
            });
        }
    }, [idol.isFavorite, prevIsFavorite, controls]);

    const isInactive = ['inactive', 'former'].includes(idol.status?.toLowerCase());
    const imgSrc = convertDriveLink(idol.image, 600);

    return (
        <motion.div
            role="button"
            tabIndex={0}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            onClick={() => onClick(idol)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onClick(idol);
                }
            }}
            className={cn(
                "@container group relative aspect-[3/4.1] rounded-[24px] @xs:rounded-[32px] @md:rounded-[40px] overflow-hidden cursor-pointer transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1 will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink",
                theme === 'dark' ? "bg-slate-900 shadow-[0_18px_36px_-14px_rgba(0,0,0,0.65)]" : "bg-white shadow-lg shadow-slate-200/80",
                !imageLoaded && !imageError && "animate-pulse"
            )}
        >
            {/* Top-left badges */}
            <div className="absolute top-3 left-3 @xs:top-4 @xs:left-4 z-20 flex flex-col gap-1.5 items-start">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 border border-white/10 text-white text-[9px] @xs:text-[10px] font-black uppercase tracking-widest shadow-md">
                    {idol.group ? (
                        <Users size={12} className="text-brand-pink shrink-0" />
                    ) : (
                        <Music size={12} className="text-brand-pink shrink-0" />
                    )}
                    <span>{idol.group ? 'Group' : 'Soloist'}</span>
                </div>
                {isInactive && (
                    <div className="overflow-hidden ring-1 ring-white/20 rounded-lg shadow-lg skew-x-[-10deg]">
                        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-black/75 text-white border-l-3 border-amber-400">
                            <span className="relative flex h-1.5 w-1.5 shrink-0">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500"></span>
                            </span>
                            <span className="text-[9px] font-black uppercase tracking-[0.18em] leading-none text-amber-200 italic">Inactive</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Top-right action buttons */}
            {user && (
                <div className="absolute top-3 right-3 @xs:top-4 @xs:right-4 z-20 flex flex-col gap-1.5">
                    <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={(e) => {
                            e.stopPropagation();
                            onLike(idol.id);
                        }}
                        className="p-2 @xs:p-2.5 rounded-full bg-black/60 border border-white/10 text-white hover:text-yellow-400 hover:border-yellow-400/30 transition-colors"
                        title={idol.isFavorite ? "Unfavorite Idol" : "Favorite Idol"}
                    >
                        <motion.div animate={controls}>
                            <Star className={cn("w-4 h-4 @xs:w-[18px] @xs:h-[18px] transition-colors duration-200", idol.isFavorite && "fill-yellow-400 text-yellow-400")} />
                        </motion.div>
                    </motion.button>
                    {onEdit && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit(idol);
                            }}
                            className="p-2 @xs:p-2.5 rounded-full bg-black/60 border border-white/10 text-white hover:text-brand-pink transition-colors active:scale-90"
                            title="Edit Idol"
                        >
                            <Edit2 className="w-4 h-4 @xs:w-[18px] @xs:h-[18px]" />
                        </button>
                    )}
                </div>
            )}

            {/* Main Image */}
            {imgSrc && !imageError ? (
                <motion.img
                    initial={{ opacity: 0 }}
                    animate={{ opacity: imageLoaded ? 1 : 0 }}
                    transition={{ duration: 0.4 }}
                    src={imgSrc}
                    alt={idol.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    style={(() => {
                        const pos = idol.imagePosition || { x: 50, y: 35 };
                        const x = pos?.x ?? 50;
                        const y = pos?.y ?? 35;
                        const scale = Math.min(Math.max(Number(idol.imageScale ?? 1), 1), 2);
                        const fit = idol.imageFit ?? 'cover';
                        const s = { objectFit: fit, objectPosition: `${x}% ${y}%` };
                        if (scale !== 1) {
                            s.transform = `scale(${scale})`;
                            s.transformOrigin = `${x}% ${y}%`;
                        }
                        return s;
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
                    {idol.group ? <Users size={36} className="opacity-40" /> : <Music size={36} className="opacity-40" />}
                </div>
            )}

            {/* Gradient Overlay */}
            <div className={cn(
                "absolute inset-0 bg-gradient-to-t transition-opacity duration-500",
                theme === 'dark'
                    ? "from-slate-950 via-slate-950/35 to-transparent opacity-90 group-hover:opacity-75"
                    : "from-black/85 via-black/20 to-transparent opacity-85 group-hover:opacity-70"
            )} />

            {/* Content — fluidly sized with container queries */}
            <div className="absolute inset-0 p-3.5 @xs:p-5 @sm:p-6 flex flex-col justify-end z-10">
                <div className="space-y-1 transition-transform duration-300 ease-out group-hover:-translate-y-1">
                    <p className="text-brand-pink font-black text-[9px] @xs:text-[10px] @sm:text-xs tracking-[0.2em] uppercase truncate">
                        {(() => {
                            const groupCo = idol.company || (idol.groupId && groups.find(g => g.id === idol.groupId)?.company);
                            const soloCo = idol.soloCompany;
                            const subs = (idol.subUnits || []).map(s => typeof s === 'string' ? s : (s.group || s)).filter(Boolean);
                            const parts = [];
                            if (groupCo) parts.push(<Highlight key="g" text={groupCo} highlight={searchTerm} />);
                            if (soloCo) parts.push(<span key="solo" className="opacity-80"> | </span>, <Highlight key="sc" text={soloCo} highlight={searchTerm} />);
                            if (subs.length) parts.push(<span key="su" className="opacity-80"> | </span>, <Highlight key="sub" text={subs.join(', ')} highlight={searchTerm} />);
                            return parts.length ? <>{parts}</> : <Highlight text="-" highlight={searchTerm} />;
                        })()}
                    </p>
                    <h3
                        className="font-black text-white group-hover:text-brand-pink transition-colors tracking-tight leading-[1.1] line-clamp-2 break-words"
                        style={{ fontSize: 'clamp(1rem, 11cqi, 2rem)' }}
                    >
                        <Highlight text={idol.name} highlight={searchTerm} />
                    </h3>
                    {idol.koreanName && (
                        <p className="text-slate-300 font-bold tracking-wider text-[10px] @xs:text-xs uppercase opacity-80 truncate">
                            {idol.koreanName}
                        </p>
                    )}
                </div>

                {/* Hover footer row — GPU transform/opacity only (no max-height reflow) */}
                <div className="mt-2.5 flex items-center justify-between gap-2 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 transition-[transform,opacity] duration-200 ease-out">
                    <div className="flex gap-2 flex-wrap min-w-0">
                        {idol.group && idol.memberCount > 0 && (
                            <div className="flex items-center gap-1.5 text-[10px] @xs:text-xs text-white font-black uppercase tracking-wider bg-black/55 px-2.5 py-1.5 rounded-xl border border-white/20 whitespace-nowrap">
                                <Users size={12} className="text-brand-pink shrink-0" />
                                <span>{idol.memberCount} Members</span>
                            </div>
                        )}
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
