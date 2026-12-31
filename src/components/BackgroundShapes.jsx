import React from 'react';
import { cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';
import { convertDriveLink } from '../lib/storage';

export function BackgroundShapes({ image }) {
    const { theme } = useTheme();

    return (
        <div className="fixed inset-0 overflow-hidden pointer-events-none -z-50">
            {/* Dynamic Ambient Background (low-res image for cheap GPU blur) */}
            {image && (
                <div className="absolute inset-0">
                    <img
                        src={convertDriveLink(image, 200)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover blur-3xl scale-125 opacity-30"
                    />
                    <div className={cn("absolute inset-0", theme === 'dark' ? "bg-slate-950/80" : "bg-white/75")} />
                </div>
            )}

            {/* Lightweight static radial gradients instead of animated blur-[100px] mix-blend-overlay */}
            <div
                className="absolute top-[-15%] left-[-10%] w-[600px] h-[600px] rounded-full opacity-25"
                style={{
                    background: 'radial-gradient(circle, rgba(236,72,153,0.35) 0%, rgba(236,72,153,0) 70%)'
                }}
            />
            <div
                className="absolute bottom-[-15%] right-[-10%] w-[700px] h-[700px] rounded-full opacity-25"
                style={{
                    background: 'radial-gradient(circle, rgba(139,92,246,0.3) 0%, rgba(139,92,246,0) 70%)'
                }}
            />
        </div>
    );
}
