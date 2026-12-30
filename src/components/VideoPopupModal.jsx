import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, X, Youtube, PlayCircle } from 'lucide-react';
import { cn, getYouTubeEmbedSrc } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';

/**
 * Shared Theater Video Popup Modal with Back/Close header and right-side playlist sidebar.
 */
export function VideoPopupModal({ video, videos = [], onSelectVideo, onClose }) {
    const { theme } = useTheme();
    const playlistRef = useRef(null);
    const list = Array.isArray(videos) ? videos.filter((v) => v && v.url) : [];
    const hasPlaylist = list.length > 1;

    useEffect(() => {
        if (!video) return;

        const prevBodyOverflow = document.body.style.overflow;
        const prevHtmlOverflow = document.documentElement.style.overflow;
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';

        const preventBgScroll = (e) => {
            // อนุญาตให้เลื่อนได้เฉพาะในแถบ playlist ด้านขวา
            const playlistEl = playlistRef.current;
            if (playlistEl && playlistEl.contains(e.target)) {
                const { scrollTop, scrollHeight, clientHeight } = playlistEl;
                const canScroll = scrollHeight > clientHeight;
                if (canScroll) {
                    const atTop = scrollTop <= 0 && e.deltaY < 0;
                    const atBottom = scrollTop + clientHeight >= scrollHeight - 1 && e.deltaY > 0;
                    if (!atTop && !atBottom) return;
                }
            }
            e.preventDefault();
        };

        document.addEventListener('wheel', preventBgScroll, { passive: false });
        document.addEventListener('touchmove', preventBgScroll, { passive: false });

        return () => {
            document.body.style.overflow = prevBodyOverflow;
            document.documentElement.style.overflow = prevHtmlOverflow;
            document.removeEventListener('wheel', preventBgScroll);
            document.removeEventListener('touchmove', preventBgScroll);
        };
    }, [video]);

    return (
        <AnimatePresence>
            {video && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overscroll-contain"
                >
                    <motion.div
                        initial={{ scale: 0.94, opacity: 0, y: 12 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.94, opacity: 0, y: 12 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                        onClick={(e) => e.stopPropagation()}
                        className={cn(
                            'w-full rounded-[28px] overflow-hidden shadow-2xl border flex flex-col max-h-[90vh]',
                            hasPlaylist ? 'max-w-6xl' : 'max-w-4xl',
                            theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
                        )}
                    >
                        {/* Header */}
                        <div
                            className={cn(
                                'flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b shrink-0',
                                theme === 'dark' ? 'border-white/10' : 'border-slate-200'
                            )}
                        >
                            <button
                                type="button"
                                onClick={onClose}
                                className={cn(
                                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-colors shrink-0',
                                    theme === 'dark'
                                        ? 'border-white/15 text-slate-200 hover:bg-white/10'
                                        : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                                )}
                            >
                                <ArrowLeft size={14} />
                                Back
                            </button>
                            <p
                                className={cn(
                                    'flex-1 min-w-0 text-sm font-bold truncate text-center',
                                    theme === 'dark' ? 'text-white' : 'text-slate-900'
                                )}
                            >
                                {video.title || 'Featured Video'}
                            </p>
                            <button
                                type="button"
                                onClick={onClose}
                                className={cn(
                                    'p-2 rounded-full transition-colors shrink-0',
                                    theme === 'dark'
                                        ? 'hover:bg-white/10 text-slate-300'
                                        : 'hover:bg-slate-100 text-slate-600'
                                )}
                                aria-label="Close video"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Body: Player + Optional Playlist Sidebar */}
                        <div className="flex flex-col lg:flex-row min-h-0 flex-1 overflow-hidden">
                            <div className="flex-1 min-w-0 bg-black flex items-center justify-center">
                                <div className="relative aspect-video w-full">
                                    <iframe
                                        key={video.url}
                                        width="100%"
                                        height="100%"
                                        src={(() => {
                                            const base = getYouTubeEmbedSrc(video.url) || '';
                                            if (!base) return '';
                                            return `${base}${base.includes('?') ? '&' : '?'}autoplay=1`;
                                        })()}
                                        title={video.title || 'YouTube video player'}
                                        frameBorder="0"
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                        allowFullScreen
                                        className="absolute inset-0 w-full h-full"
                                    />
                                </div>
                            </div>

                            {hasPlaylist && (
                                <div
                                    className={cn(
                                        'w-full lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l flex flex-col max-h-60 lg:max-h-full overflow-hidden',
                                        theme === 'dark'
                                            ? 'bg-slate-950/60 border-white/10'
                                            : 'bg-slate-50 border-slate-200'
                                    )}
                                >
                                    <div
                                        className={cn(
                                            'px-4 py-3 border-b shrink-0 flex items-center justify-between',
                                            theme === 'dark' ? 'border-white/10' : 'border-slate-200'
                                        )}
                                    >
                                        <span className="text-[11px] font-black uppercase tracking-widest text-brand-pink flex items-center gap-1.5">
                                            <Youtube size={14} /> Videos
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-400">{list.length}</span>
                                    </div>
                                    <div ref={playlistRef} className="overflow-y-auto overscroll-contain custom-scrollbar p-2.5 space-y-2 flex-1">
                                        {list.map((v, idx) => {
                                            const isActive =
                                                v.url === video.url && (v.title || '') === (video.title || '');
                                            const vEmbed = getYouTubeEmbedSrc(v.url) || '';
                                            const vMatch = vEmbed.match(/\/embed\/([^?&/]+)/);
                                            const vThumbId =
                                                vMatch && vMatch[1] !== 'videoseries' ? vMatch[1] : null;
                                            const vThumb = vThumbId
                                                ? `https://img.youtube.com/vi/${vThumbId}/mqdefault.jpg`
                                                : null;
                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => onSelectVideo && onSelectVideo(v)}
                                                    className={cn(
                                                        'w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer',
                                                        isActive
                                                            ? 'bg-brand-pink/15 border-brand-pink/50'
                                                            : theme === 'dark'
                                                                ? 'border-transparent hover:bg-white/5'
                                                                : 'border-transparent hover:bg-slate-200/70'
                                                    )}
                                                >
                                                    <div className="w-24 aspect-video rounded-lg overflow-hidden bg-black shrink-0 relative">
                                                        {vThumb ? (
                                                            <img
                                                                src={vThumb}
                                                                alt={v.title || 'Video'}
                                                                className="w-full h-full object-cover"
                                                                loading="lazy"
                                                            />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-slate-500">
                                                                <Youtube size={18} />
                                                            </div>
                                                        )}
                                                        {isActive && (
                                                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                                                <PlayCircle
                                                                    size={18}
                                                                    className="text-brand-pink fill-white"
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p
                                                            className={cn(
                                                                'text-xs font-bold line-clamp-2 leading-snug',
                                                                isActive
                                                                    ? 'text-brand-pink'
                                                                    : theme === 'dark'
                                                                        ? 'text-slate-200'
                                                                        : 'text-slate-800'
                                                            )}
                                                        >
                                                            {v.title || 'Untitled'}
                                                        </p>
                                                        {isActive && (
                                                            <span className="inline-block mt-1 text-[9px] font-black uppercase tracking-widest text-brand-pink">
                                                                Playing
                                                            </span>
                                                        )}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
