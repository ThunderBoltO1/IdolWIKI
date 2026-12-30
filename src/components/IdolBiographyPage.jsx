import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useTheme } from '../context/ThemeContext';
import { ArrowLeft, BookOpen, Copy, Check } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { cn, formatBiographyText } from '../lib/utils';

function isHeadingLine(line, prevBlank, nextLine) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 48) return false;
  if (/[.!?…]$/.test(trimmed)) return false;
  return prevBlank && Boolean(nextLine && nextLine.trim());
}

export function IdolBiographyPage() {
  const { idolId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const [fromState, setFromState] = useState(null);
  const [loaded, setLoaded] = useState(null);
  const [fontSize, setFontSize] = useState('base'); // 'sm' | 'base' | 'lg'
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (location.state?.biography != null && location.state?.name != null) {
      setFromState({ biography: location.state.biography, name: location.state.name });
      return;
    }
    if (!idolId) return;
    getDoc(doc(db, 'idols', idolId))
      .then((snap) => {
        if (!snap.exists()) {
          setLoaded({ error: true });
          return;
        }
        const d = snap.data();
        setLoaded({
          name: d.name || 'Idol',
          biography: d.description || d.biography || 'No biography available.',
        });
      })
      .catch(() => setLoaded({ error: true }));
  }, [idolId, location.state]);

  const name = fromState?.name ?? loaded?.name;
  const biography = fromState?.biography ?? loaded?.biography;
  const error = !fromState && loaded?.error;
  const loading = !fromState && !loaded && idolId;

  if (loading) {
    return (
      <div className={cn('min-h-screen flex items-center justify-center', theme === 'dark' ? 'bg-slate-950' : 'bg-slate-50')}>
        <p className={cn('text-sm', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>กำลังโหลด...</p>
      </div>
    );
  }

  if (error || (!fromState && !loaded?.biography && !loaded?.name)) {
    return (
      <div className={cn('min-h-screen flex flex-col items-center justify-center gap-4 px-4', theme === 'dark' ? 'bg-slate-950' : 'bg-slate-50')}>
        <p className={cn('text-sm', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>ไม่พบข้อมูล หรือเกิดข้อผิดพลาด</p>
        <button
          type="button"
          onClick={() => navigate(idolId ? `/idol/${idolId}` : '/')}
          className={cn('px-4 py-2 rounded-xl text-sm font-medium border', theme === 'dark' ? 'bg-slate-800 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-700')}
        >
          กลับ
        </button>
      </div>
    );
  }

  const handleCopy = () => {
    if (!biography) return;
    navigator.clipboard.writeText(biography).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const lines = (biography || '').split('\n');
  const sizeClass = fontSize === 'sm' ? 'text-[14px] leading-7' : fontSize === 'lg' ? 'text-[17px] leading-8' : 'text-[15.5px] leading-[1.8]';

  return (
    <div className={cn('min-h-screen', theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900')}>
      <Helmet>
        <title>Biography - {name} | K-Pop Wiki</title>
      </Helmet>
      <div className="max-w-3xl mx-auto px-4 py-6 md:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/idol/${idolId}`)}
              className={cn(
                'p-3 rounded-2xl transition-all active:scale-95 shadow-sm border',
                theme === 'dark' ? 'bg-slate-800 border-white/5 hover:bg-slate-700' : 'bg-white border-slate-100 hover:bg-slate-50'
              )}
              aria-label="Back to idol profile"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.2em] text-brand-pink">
                <BookOpen size={13} />
                <span>Biography</span>
              </div>
              <h1 className="text-lg md:text-2xl font-black tracking-tight">{name}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className={cn('flex items-center rounded-xl border p-1', theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200')}>
              {['sm', 'base', 'lg'].map((s, idx) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFontSize(s)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-bold transition-colors',
                    fontSize === s
                      ? 'bg-brand-pink text-white'
                      : theme === 'dark' ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
                  )}
                  title="Change text size"
                >
                  {idx === 0 ? 'A-' : idx === 1 ? 'A' : 'A+'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95',
                theme === 'dark' ? 'bg-slate-900 border-white/10 hover:bg-slate-800 text-slate-200' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              )}
            >
              {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <article className={cn(
          'rounded-3xl p-6 sm:p-8 md:p-10 border shadow-sm',
          theme === 'dark' ? 'bg-slate-900/60 border-white/10' : 'bg-white border-slate-200/80'
        )}>
          <div className={cn('max-w-[65ch] mx-auto', sizeClass, theme === 'dark' ? 'text-slate-300' : 'text-slate-700')}>
            {lines.map((line, i) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={i} className="h-3" />;
              const prevBlank = i === 0 || !lines[i - 1].trim();
              const nextLine = lines[i + 1];
              if (isHeadingLine(line, prevBlank, nextLine)) {
                return (
                  <h2
                    key={i}
                    className={cn(
                      'flex items-center gap-3 text-base md:text-lg font-black tracking-tight text-brand-pink mt-7 mb-3 first:mt-0 pb-2 border-b',
                      theme === 'dark' ? 'border-white/10' : 'border-slate-100'
                    )}
                  >
                    <span className="w-1 h-5 rounded-full bg-gradient-to-b from-brand-pink to-brand-purple shrink-0" />
                    <span dangerouslySetInnerHTML={{ __html: formatBiographyText(trimmed) }} />
                  </h2>
                );
              }
              return (
                <p
                  key={i}
                  className="mb-4 last:mb-0"
                  dangerouslySetInnerHTML={{ __html: formatBiographyText(trimmed) }}
                />
              );
            })}
          </div>
        </article>
      </div>
    </div>
  );
}
