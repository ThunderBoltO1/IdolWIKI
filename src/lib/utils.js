import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
    return twMerge(clsx(inputs));
}

/**
 * Restore page scroll and force repaint after closing modals.
 * Fixes issue where content doesn't render until user scrolls/refreshes.
 */
/**
 * Strip HTML tags – leave only plain text (for AI/chat responses)
 */
export function stripHtml(text) {
    if (!text || typeof text !== 'string') return text;
    return text.replace(/<[^>]+>/g, '');
}

/**
 * Escape HTML for safe display (Biography etc.)
 */
function escapeHtml(s) {
    if (typeof s !== 'string') return '';
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Format biography plain text with simple markup into safe HTML.
 * Use **ตัวหนา** for bold, *ตัวเอียง* for italic, __ขีดเส้นใต้__ for underline.
 */
export function formatBiographyText(text) {
    if (!text || typeof text !== 'string') return '';
    const escaped = escapeHtml(text);
    return escaped
        .replace(/__(.+?)__/g, '<u>$1</u>')
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
        .replace(/\*([^*]+?)\*/g, '<i>$1</i>');
}

export function restorePageScroll() {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    requestAnimationFrame(() => {
        const y = window.scrollY ?? document.documentElement.scrollTop;
        window.scrollTo(0, y);
    });
}

/**
 * Get YouTube embed URL for both videos and playlists.
 * Video: https://www.youtube.com/embed/VIDEO_ID
 * Playlist: https://www.youtube.com/embed/videoseries?list=PLAYLIST_ID
 */
export function getYouTubeEmbedSrc(url) {
    if (!url) return null;
    try {
        const urlObj = new URL(url);
        const host = urlObj.hostname.toLowerCase();
        const allowedYouTubeHosts = new Set([
            'youtube.com',
            'www.youtube.com',
            'm.youtube.com',
            'youtube-nocookie.com',
            'www.youtube-nocookie.com'
        ]);
        if (allowedYouTubeHosts.has(host)) {
            const listId = urlObj.searchParams.get('list');
            if (listId) {
                return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}`;
            }
            const v = urlObj.searchParams.get('v');
            if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
            if (urlObj.pathname?.startsWith('/embed/')) {
                const id = urlObj.pathname.substring('/embed/'.length).split('?')[0];
                if (id && id !== 'videoseries') return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
            }
        } else if (host === 'youtu.be' || host === 'www.youtu.be') {
            const videoId = urlObj.pathname?.substring(1)?.split('?')[0];
            if (videoId) return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`;
        }
    } catch {
        if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
            return `https://www.youtube.com/embed/${encodeURIComponent(url)}`;
        }
    }
    return null;
}

/**
 * Categorize album/release by title text.
 * @returns {'album'|'mini'|'single'|'other'}
 */
export function getAlbumType(title) {
    if (!title || typeof title !== 'string') return 'other';
    const t = title.toLowerCase();
    if (/\bsingle\b/i.test(t) || /digital single/i.test(t)) return 'single';
    if (/mini album/i.test(t) || /\bep\b/i.test(t) || / - ep$/i.test(t)) return 'mini';
    if (/\balbum\b/i.test(t)) return 'album';
    return 'other';
}

/**
 * Group albums into { albums, mini, singles, other } by title
 */
export function groupAlbumsByType(albums) {
    const result = { albums: [], mini: [], singles: [], other: [] };
    (albums || []).forEach((a) => {
        const type = getAlbumType(a.title);
        result[type === 'album' ? 'albums' : type === 'mini' ? 'mini' : type === 'single' ? 'singles' : 'other'].push(a);
    });
    const sortByDate = (arr) => arr.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    sortByDate(result.albums);
    sortByDate(result.mini);
    sortByDate(result.singles);
    sortByDate(result.other);
    return result;
}

export function getRelativeTime(timestamp) {
    if (!timestamp) return 'Just now';
    const ts = typeof timestamp === 'number' ? timestamp : (timestamp?.toMillis ? timestamp.toMillis() : Number(timestamp));
    const diff = Date.now() - ts;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
}

export function calculateZodiac(dateString) {
    if (!dateString) return null;
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return null;
    const day = date.getDate();
    const month = date.getMonth() + 1;

    if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return "Aries ♈";
    if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return "Taurus ♉";
    if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return "Gemini ♊";
    if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return "Cancer ♋";
    if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return "Leo ♌";
    if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return "Virgo ♍";
    if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return "Libra ♎";
    if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return "Scorpio ♏";
    if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return "Sagittarius ♐";
    if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return "Capricorn ♑";
    if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return "Aquarius ♒";
    if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) return "Pisces ♓";
    return null;
}
