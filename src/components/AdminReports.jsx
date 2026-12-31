import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Flag, Check, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { collection, onSnapshot, orderBy, query, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';
import { cn, getRelativeTime } from '../lib/utils';
import { BackgroundShapes } from './BackgroundShapes';

export function AdminReports({ onBack }) {
    const { theme } = useTheme();
    const { user } = useAuth();
    const toast = useToast();
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState(null);
    const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'resolved'

    useEffect(() => {
        const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
        const unsub = onSnapshot(
            q,
            (snapshot) => {
                setReports(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
                setLoading(false);
            },
            (err) => {
                console.error('Error loading reports:', err);
                setLoading(false);
            }
        );
        return () => unsub();
    }, []);

    const handleResolve = async (report) => {
        setProcessingId(report.id);
        try {
            await updateDoc(doc(db, 'reports', report.id), {
                status: 'resolved',
                resolvedAt: serverTimestamp(),
                resolvedBy: user?.uid || user?.id || null,
            });
            toast.success('Report marked as resolved');
        } catch (err) {
            console.error(err);
            toast.error('Failed to update report');
        } finally {
            setProcessingId(null);
        }
    };

    const handleDelete = async (reportId) => {
        setProcessingId(reportId);
        try {
            await deleteDoc(doc(db, 'reports', reportId));
            toast.success('Report deleted');
        } catch (err) {
            console.error(err);
            toast.error('Failed to delete report');
        } finally {
            setProcessingId(null);
        }
    };

    const filteredReports = reports.filter((r) => {
        if (filter === 'pending') return (r.status || 'pending') !== 'resolved';
        if (filter === 'resolved') return r.status === 'resolved';
        return true;
    });

    return (
        <div className="container mx-auto px-4 py-8 min-h-screen max-w-6xl">
            <BackgroundShapes />

            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                <div className="flex items-center gap-4">
                    <button
                        type="button"
                        onClick={onBack}
                        className={cn(
                            'p-3 rounded-2xl transition-all active:scale-95 shadow-sm border',
                            theme === 'dark'
                                ? 'bg-slate-800 border-white/5 hover:bg-slate-700 text-white'
                                : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-900'
                        )}
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className={cn('text-2xl md:text-4xl font-black tracking-tight flex items-center gap-3', theme === 'dark' ? 'text-white' : 'text-slate-900')}>
                            <Flag className="text-red-500" size={30} />
                            Reports
                        </h1>
                        <p className={cn('text-sm font-medium mt-1', theme === 'dark' ? 'text-slate-400' : 'text-slate-500')}>
                            Review user and content reports ({reports.length} total)
                        </p>
                    </div>
                </div>

                <div className={cn('flex items-center gap-1 p-1 rounded-2xl border', theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200')}>
                    {['all', 'pending', 'resolved'].map((key) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setFilter(key)}
                            className={cn(
                                'px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-colors',
                                filter === key
                                    ? 'bg-brand-pink text-white'
                                    : theme === 'dark' ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
                            )}
                        >
                            {key}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="py-20 flex justify-center">
                    <Loader2 className="animate-spin text-brand-pink" size={36} />
                </div>
            ) : filteredReports.length === 0 ? (
                <div className={cn('rounded-3xl p-12 border text-center', theme === 'dark' ? 'bg-slate-900/50 border-white/10 text-slate-400' : 'bg-white border-slate-200 text-slate-500')}>
                    <AlertCircle className="mx-auto mb-3 opacity-40" size={36} />
                    <p className="text-sm font-bold">No reports found</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {filteredReports.map((report) => {
                        const isResolved = report.status === 'resolved';
                        return (
                            <motion.div
                                key={report.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={cn(
                                    'rounded-3xl p-5 md:p-6 border flex flex-col md:flex-row md:items-center justify-between gap-4',
                                    theme === 'dark' ? 'bg-slate-900/60 border-white/10' : 'bg-white border-slate-200 shadow-sm'
                                )}
                            >
                                <div className="space-y-2 min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className={cn(
                                            'px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest',
                                            isResolved
                                                ? 'bg-emerald-500/15 text-emerald-500'
                                                : 'bg-red-500/15 text-red-500'
                                        )}>
                                            {isResolved ? 'Resolved' : 'Pending'}
                                        </span>
                                        <span className="text-xs font-bold uppercase tracking-wider text-brand-pink">
                                            {report.targetType || 'Report'}
                                        </span>
                                        <span className="text-xs text-slate-400">
                                            {getRelativeTime(report.createdAt?.toMillis?.())}
                                        </span>
                                    </div>
                                    <p className={cn('text-sm font-bold break-words', theme === 'dark' ? 'text-white' : 'text-slate-900')}>
                                        {report.reason || report.message || 'No reason provided'}
                                    </p>
                                    {report.commentText && (
                                        <p className={cn('text-xs p-3 rounded-xl border italic break-words', theme === 'dark' ? 'bg-slate-950/40 border-white/5 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600')}>
                                            "{report.commentText}"
                                        </p>
                                    )}
                                    <p className="text-xs text-slate-500">
                                        Target: <span className="font-semibold">{report.targetName || report.targetId || '-'}</span>
                                        {' · '}
                                        By: <span className="font-semibold">{report.reportedByName || report.reporterName || report.reportedBy || 'Unknown'}</span>
                                    </p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {!isResolved && (
                                        <button
                                            type="button"
                                            disabled={processingId === report.id}
                                            onClick={() => handleResolve(report)}
                                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                                        >
                                            <Check size={14} /> Resolve
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        disabled={processingId === report.id}
                                        onClick={() => handleDelete(report.id)}
                                        className={cn(
                                            'p-2.5 rounded-xl border text-red-500 transition-colors disabled:opacity-50',
                                            theme === 'dark' ? 'border-red-500/30 hover:bg-red-500/15' : 'border-red-200 hover:bg-red-50'
                                        )}
                                        title="Delete report"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default AdminReports;
