import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, User, Star, LogOut, } from 'lucide-react';
import { cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from '../context/LanguageContext';
import { convertDriveLink } from '../lib/storage';
import { UserAvatar } from './UserAvatar';

export function UserDropdown({ user, isAdmin, onProfileClick, onFavoritesClick, onLogoutRequest }) {
    const { theme } = useTheme();
    const t = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const userMenuItems = [
        { label: t('userMenu.profile'), icon: User, action: onProfileClick },
        { label: t('userMenu.favorites'), icon: Star, action: onFavoritesClick },
    ];

    return (
        <div className="relative" ref={dropdownRef}>
            <button onClick={() => setIsOpen(!isOpen)} className="block hover:scale-110 transition-transform active:scale-100 focus:outline-none">
                <UserAvatar
                    src={user.avatar}
                    name={user.name}
                    username={user.username}
                    className={cn(
                        "w-9 h-9 rounded-full border shadow-sm",
                        theme === 'dark' ? "border-white/20" : "border-slate-200"
                    )}
                    textClassName="text-xs font-bold"
                />
            </button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                        className={cn(
                            "absolute right-0 mt-4 w-64 rounded-3xl shadow-2xl border overflow-hidden z-10",
                            theme === 'dark' ? "bg-slate-900 border-white/10" : "bg-white border-slate-100"
                        )}
                    >
                        <div className={cn("p-4 border-b", theme === 'dark' ? "border-white/5" : "border-slate-100")}>
                            <p className={cn("text-sm font-bold truncate", theme === 'dark' ? "text-white" : "text-slate-900")}>{user.name}</p>
                            <p className="text-xs text-brand-pink uppercase font-black tracking-widest">{user.role}</p>
                        </div>
                        <div className="p-2">
                            {userMenuItems.map(item => {
                                if (!item.action) return null;
                                return (
                                    <button key={item.label} onClick={() => { item.action(); setIsOpen(false); }} className={cn("w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold flex items-center gap-3 transition-colors", theme === 'dark' ? "hover:bg-white/5 text-slate-300" : "hover:bg-slate-100 text-slate-700")}>
                                        <item.icon size={16} />
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}
                            {isAdmin && (
                                <>
                                    <div className={cn("my-1 h-px", theme === 'dark' ? "bg-white/5" : "bg-slate-100")} />
                                    <button
                                        onClick={() => {
                                            navigate('/admin');
                                            setIsOpen(false);
                                        }}
                                        className={cn(
                                            "w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold flex items-center gap-3 transition-colors",
                                            theme === 'dark' ? "hover:bg-brand-pink/10 text-brand-pink" : "hover:bg-brand-pink/10 text-brand-pink"
                                        )}
                                    >
                                        <Settings size={16} />
                                        <span>{t('userMenu.manage')}</span>
                                    </button>
                                </>
                            )}
                        </div>
                        <div className={cn("p-2 border-t", theme === 'dark' ? "border-white/5" : "border-slate-100")}>
                            <button onClick={() => { onLogoutRequest(); setIsOpen(false); }} className={cn("w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold flex items-center gap-3 transition-colors", theme === 'dark' ? "hover:bg-red-900/20 text-red-400" : "hover:bg-red-50 text-red-500")}>
                                <LogOut size={16} />
                                <span>{t('userMenu.logout')}</span>
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}