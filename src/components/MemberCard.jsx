import React, { useState, useEffect, useRef } from 'react';
import { motion, useAnimation } from 'framer-motion';
import { Star, ChevronRight, Trash2, Users } from 'lucide-react';
import { cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { convertDriveLink } from '../lib/storage';

function usePrevious(value) {
    const ref = useRef();
    useEffect(() => {
        ref.current = value;
    });
    return ref.current;
}

export const MemberCard = React.memo(function MemberCard({ member, onClick, onImageClick, id, onSearchPosition, onFavorite, onRemove }) {
    const { theme } = useTheme();
    const { user } = useAuth();
    const [imageError, setImageError] = useState(false);

    const controls = useAnimation();
    const prevIsFavorite = usePrevious(member.isFavorite);

    useEffect(() => {
        if (member.isFavorite && !prevIsFavorite) {
            controls.start({
                scale: [1, 1.35, 1.1],
                rotate: [0, -10, 10, 0],
                transition: { duration: 0.4, ease: "easeInOut" }
            });
        }
    }, [member.isFavorite, prevIsFavorite, controls]);

    const handlePositionClick = (e, pos) => {
        e.stopPropagation();
        if (onSearchPosition) onSearchPosition(pos);
    };

    const handleFavoriteClick = (e) => {
        e.stopPropagation();
        if (onFavorite) onFavorite();
    };

    const getPositionStyle = () => {
        return theme === 'dark'
            ? "bg-slate-800/80 text-slate-400 border-white/5 group-hover:border-brand-pink/25"
            : "bg-slate-50 text-slate-600 border-slate-200 group-hover:border-brand-pink/20";
    };

    const isInactive = ['inactive', 'former'].includes(member.status?.toLowerCase());
    const imgSrc = convertDriveLink(member.image, 400);

    return (
        <motion.div
            id={id}
            role="button"
            tabIndex={0}
            variants={{
                hidden: { opacity: 0, y: 20, scale: 0.96 },
                show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 320, damping: 28 } }
            }}
            onClick={() => { if (onClick) onClick(member); }}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (onClick) onClick(member);
                }
            }}
            className={cn(
                "relative group rounded-3xl p-4 sm:p-5 overflow-hidden cursor-pointer transition-all duration-300 border h-full flex flex-col justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink",
                isInactive && "opacity-75 saturate-[0.8] hover:opacity-100 hover:saturate-100",
                theme === 'dark'
                    ? "bg-slate-900/50 border-white/10 hover:border-brand-pink/30"
                    : "bg-white border-slate-200/80 shadow-lg shadow-slate-200/50 hover:shadow-xl hover:border-slate-300"
            )}
        >
            <div className="absolute top-0 right-0 w-40 h-40 bg-brand-pink/5 rounded-full blur-2xl -mr-20 -mt-20 transition-colors duration-500 group-hover:bg-brand-pink/15 pointer-events-none" />

            {/* Floating Chevron so it never steals horizontal space from text/badges */}
            <div className="hidden sm:flex absolute top-4 right-4 z-20 p-2 rounded-full bg-brand-pink/10 text-brand-pink opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-1 group-hover:translate-x-0 pointer-events-none">
                <ChevronRight size={18} />
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 md:gap-6 relative z-10 h-full">
                {/* Portrait */}
                <div
                    className="relative shrink-0 cursor-zoom-in"
                    onClick={(e) => {
                        e.stopPropagation();
                        if (onImageClick) onImageClick(member.image);
                    }}
                >
                    {imgSrc && !imageError ? (
                        <img
                            src={imgSrc}
                            alt={member.name}
                            loading="lazy"
                            decoding="async"
                            onError={() => setImageError(true)}
                            className="w-28 h-40 sm:w-32 sm:h-44 md:w-36 md:h-48 rounded-2xl object-cover object-top border-2 border-white/10 shadow-lg transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                    ) : (
                        <div className="w-28 h-40 sm:w-32 sm:h-44 md:w-36 md:h-48 rounded-2xl flex items-center justify-center bg-slate-800 text-slate-500 border-2 border-white/10">
                            <Users size={32} className="opacity-40" />
                        </div>
                    )}

                    {isInactive && (
                        <div className="absolute top-2.5 left-2.5 z-20 overflow-hidden ring-1 ring-white/20 rounded-lg shadow-lg skew-x-[-10deg]">
                            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-black/60 backdrop-blur-md text-white border-l-3 border-amber-400">
                                <span className="relative flex h-1.5 w-1.5 shrink-0">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500"></span>
                                </span>
                                <span className="text-[9px] font-black uppercase tracking-[0.18em] leading-none text-amber-200 italic">Inactive</span>
                            </div>
                        </div>
                    )}

                    {user && onFavorite && (
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={handleFavoriteClick}
                            className={cn(
                                "absolute top-2.5 right-2.5 z-20 p-2 rounded-full bg-black/45 backdrop-blur-md border transition-colors",
                                member.isFavorite ? "border-yellow-400/50 text-yellow-400" : "border-white/10 text-white hover:text-yellow-400 hover:border-yellow-400/30"
                            )}
                            title={member.isFavorite ? "Unfavorite" : "Favorite"}
                        >
                            <motion.div animate={controls}>
                                <Star size={16} className={cn("transition-colors duration-200", member.isFavorite ? "fill-yellow-400 text-yellow-400" : "fill-transparent stroke-current")} />
                            </motion.div>
                        </motion.button>
                    )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0 w-full flex flex-col justify-center text-center sm:text-left sm:pr-6">
                    <p
                        className="text-[11px] sm:text-xs text-brand-pink font-black uppercase tracking-[0.18em] truncate"
                        title={(member.positions && member.positions[0]) || 'Member'}
                    >
                        {(member.positions && member.positions[0]) || 'Member'}
                    </p>
                    <h4 className={cn(
                        "mt-1 text-lg sm:text-xl md:text-2xl font-black transition-colors leading-snug tracking-tight line-clamp-2 break-words",
                        theme === 'dark' ? "text-white group-hover:text-brand-pink" : "text-slate-900 group-hover:text-brand-pink"
                    )} title={member.name}>
                        {member.name}
                    </h4>

                    {(() => {
                        const allPositions = (member.positions || []).filter(Boolean);
                        // ไม่แสดงตำแหน่งแรกซ้ำกับหัวข้อสีชมพูด้านบน (เว้นแต่มีตำแหน่งเดียว)
                        const secondaryPositions = allPositions.length > 1 ? allPositions.slice(1) : allPositions;
                        const maxVisible = 3;
                        const visible = secondaryPositions.slice(0, maxVisible);
                        const remaining = secondaryPositions.length - visible.length;
                        if (visible.length === 0) return null;
                        return (
                            <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 pt-3">
                                {visible.map((pos, i) => (
                                    <span
                                        key={i}
                                        onClick={(e) => handlePositionClick(e, pos)}
                                        className={cn(
                                            "px-2.5 py-1 rounded-lg text-[9.5px] font-bold uppercase tracking-wider border whitespace-nowrap transition-colors cursor-pointer hover:opacity-80",
                                            getPositionStyle()
                                        )}
                                    >
                                        {pos}
                                    </span>
                                ))}
                                {remaining > 0 && (
                                    <span
                                        title={secondaryPositions.slice(maxVisible).join(', ')}
                                        className={cn(
                                            "px-2 py-1 rounded-lg text-[9.5px] font-bold uppercase tracking-wider border whitespace-nowrap opacity-70",
                                            getPositionStyle()
                                        )}
                                    >
                                        +{remaining}
                                    </span>
                                )}
                            </div>
                        );
                    })()}

                    {onRemove && (
                        <div className="pt-3">
                            <motion.button
                                type="button"
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={(e) => { e.stopPropagation(); onRemove(member); }}
                                className={cn(
                                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors",
                                    theme === 'dark' ? "bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-400/30" : "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"
                                )}
                                title="Remove from group"
                            >
                                <Trash2 size={14} /> Remove
                            </motion.button>
                        </div>
                    )}
                </div>
            </div>
        </motion.div>
    );
});