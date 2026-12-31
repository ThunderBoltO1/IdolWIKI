import React, { useState, useEffect } from 'react';
import { convertDriveLink } from '../lib/storage';
import { cn } from '../lib/utils';

const AVATAR_PALETTE = [
    { bg: '#4DA3FF', fg: '#0F172A' }, // Blue (like NO)
    { bg: '#F2E7F7', fg: '#0F172A' }, // Soft lavender (like PO)
    { bg: '#FF9B7A', fg: '#0F172A' }, // Coral (like TE)
    { bg: '#7CE0C3', fg: '#0F172A' }, // Mint
    { bg: '#FFD166', fg: '#0F172A' }, // Amber
    { bg: '#F9A8D4', fg: '#0F172A' }, // Pink
    { bg: '#A5B4FC', fg: '#0F172A' }, // Indigo
    { bg: '#67E8F9', fg: '#0F172A' }, // Cyan
];

export function getUserInitials(name = '') {
    const clean = String(name || '').trim();
    if (!clean) return '?';
    // ใช้ 2 ตัวอักษรแรก (ตัวพิมพ์ใหญ่) ให้เหมือนสไตล์ NO / PO / TE
    return clean.slice(0, 2).toUpperCase();
}

export function getAvatarColors(seed = '') {
    const str = String(seed || '').trim().toLowerCase();
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

/**
 * UserAvatar: แสดงรูปโปรไฟล์ผู้ใช้ ถ้าไม่มีรูปหรือโหลดรูปไม่สำเร็จจะสลับเป็นรูปตัวอักษรอัตโนมัติ (ไม่มีกรอบขาวว่าง)
 */
export function UserAvatar({
    src,
    name = '',
    username = '',
    className = 'w-10 h-10 rounded-full',
    textClassName = 'text-sm font-semibold',
    alt,
}) {
    const [failed, setFailed] = useState(false);
    const resolvedSrc = src ? convertDriveLink(src) : '';

    useEffect(() => {
        setFailed(false);
    }, [resolvedSrc]);

    const displaySeed = name || username || '?';
    const initials = getUserInitials(displaySeed);
    const { bg, fg } = getAvatarColors(displaySeed);

    if (resolvedSrc && !failed) {
        return (
            <img
                src={resolvedSrc}
                alt={alt ?? (name || username || 'User')}
                onError={() => setFailed(true)}
                className={cn('object-cover shrink-0', className)}
            />
        );
    }

    return (
        <div
            role="img"
            aria-label={alt ?? (name || username || 'User')}
            style={{ backgroundColor: bg, color: fg }}
            className={cn(
                'flex items-center justify-center shrink-0 select-none uppercase tracking-tight',
                className,
                textClassName
            )}
        >
            {initials}
        </div>
    );
}
