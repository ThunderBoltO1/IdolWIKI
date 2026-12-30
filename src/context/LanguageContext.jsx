import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { getT } from '../lib/translations';

const LanguageContext = createContext({
    lang: 'en',
    setLang: () => {},
    toggleLang: () => {},
});

export function LanguageProvider({ children }) {
    const [lang, setLangState] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('app_lang');
            return saved === 'th' ? 'th' : 'en';
        }
        return 'en';
    });

    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('app_lang', lang);
            document.documentElement.lang = lang;
        }
    }, [lang]);

    const setLang = useCallback((next) => {
        setLangState(next === 'th' ? 'th' : 'en');
    }, []);

    const toggleLang = useCallback(() => {
        setLangState((prev) => (prev === 'th' ? 'en' : 'th'));
    }, []);

    const value = useMemo(() => ({ lang, setLang, toggleLang }), [lang, setLang, toggleLang]);
    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const ctx = useContext(LanguageContext);
    if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
    return ctx;
}

export function useTranslation() {
    const { lang } = useLanguage();
    return useMemo(() => getT(lang), [lang]);
}
