import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useParams, useLocation, useSearchParams } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Loader2 } from 'lucide-react';
import { ConfirmationModal } from './components/ConfirmationModal';
import { AnimatePresence, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { ConfirmProvider } from './context/ConfirmContext';

import { ErrorBoundary } from './components/ErrorBoundary';
import { collection, onSnapshot, doc, addDoc, updateDoc, deleteDoc, arrayUnion, arrayRemove, serverTimestamp, writeBatch, setDoc, Timestamp, getDoc } from 'firebase/firestore';
import { db } from './lib/firebase';
import { cn } from './lib/utils';
import { submitPendingIdol, submitPendingGroup, submitEditRequest, submitDeleteRequest } from './lib/pendingSubmissions';
import { logAudit } from './lib/audit';
import { ToastProvider, useToast } from './components/Toast';
import { HelmetProvider } from 'react-helmet-async';

// Lazy load components for better performance (Code Splitting)
const GroupPage = React.lazy(() => import('./components/GroupPage').then(module => ({ default: module.GroupPage })));
const GroupSelection = React.lazy(() => import('./components/GroupSelection').then(module => ({ default: module.GroupSelection })));
const LoginPage = React.lazy(() => import('./components/LoginPage').then(module => ({ default: module.LoginPage })));
const GroupModal = React.lazy(() => import('./components/GroupModal').then(module => ({ default: module.GroupModal })));
const RegisterPage = React.lazy(() => import('./components/RegisterPage').then(module => ({ default: module.RegisterPage })));
const ForgotPasswordPage = React.lazy(() => import('./components/ForgotPasswordPage').then(module => ({ default: module.ForgotPasswordPage })));
const ProfilePage = React.lazy(() => import('./components/ProfilePage').then(module => ({ default: module.ProfilePage })));
const FavoritesPage = React.lazy(() => import('./components/FavoritesPage').then(module => ({ default: module.FavoritesPage })));
const IdolDetailPage = React.lazy(() => import('./components/IdolDetailPage').then(module => ({ default: module.IdolDetailPage })));
const IdolBiographyPage = React.lazy(() => import('./components/IdolBiographyPage').then(module => ({ default: module.IdolBiographyPage })));
const PublicProfilePage = React.lazy(() => import('./components/PublicProfilePage').then(module => ({ default: module.PublicProfilePage })));
const AdminManagement = React.lazy(() => import('./components/AdminManagement').then(module => ({ default: module.AdminManagement })));
const AdminUserManagement = React.lazy(() => import('./components/AdminUserManagement').then(module => ({ default: module.AdminUserManagement })));
const AdminDashboard = React.lazy(() => import('./components/AdminDashboard').then(module => ({ default: module.AdminDashboard })));
const AdminAwardManagement = React.lazy(() => import('./components/AdminAwardManagement').then(module => ({ default: module.AdminAwardManagement })));
const AdminAuditLogs = React.lazy(() => import('./components/AdminAuditLogs').then(module => ({ default: module.AdminAuditLogs })));
const AdminReports = React.lazy(() => import('./components/AdminReports').then(module => ({ default: module.AdminReports })));
const AdminSubmissionDashboard = React.lazy(() => import('./components/AdminSubmissionDashboard').then(module => ({ default: module.AdminSubmissionDashboard })));
const IdolModal = React.lazy(() => import('./components/IdolModal').then(module => ({ default: module.IdolModal })));
const CompanyDetailPage = React.lazy(() => import('./components/CompanyDetailPage').then(module => ({ default: module.CompanyDetailPage })));
const CompanyModal = React.lazy(() => import('./components/CompanyModal').then(module => ({ default: module.CompanyModal })));
const CompanyManagement = React.lazy(() => import('./components/CompanyManagement').then(module => ({ default: module.CompanyManagement })));
import { PageViewLogger } from './components/PageViewLogger';

const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[50vh]">
    <Loader2 className="animate-spin text-brand-pink" size={40} />
  </div>
);

function RequireAdmin({ children }) {
  const location = useLocation();
  const { user, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="animate-spin text-brand-pink" size={40} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, logout } = useAuth();
  const toast = useToast();

  const [_error, setError] = useState(null);
  const [rawIdols, setRawIdols] = useState([]);
  const [rawGroups, setRawGroups] = useState([]);
  const [rawCompanies, setRawCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({ group: '', company: '' });
  const [sortOption, setSortOption] = useState('name_asc');
  const { theme } = useTheme();

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('view'); // 'view', 'edit', 'create'
  const [selectedIdol, setSelectedIdol] = useState(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', onConfirm: () => { } });
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);
  const [adminDashboardInitialTab, setAdminDashboardInitialTab] = useState('idols');

  // Error Handler
  useEffect(() => {
    const handleError = (event) => {
      setError({
        message: event.message,
        source: event.filename,
        line: event.lineno,
        col: event.colno,
        error: event.error?.stack
      });
    };
    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  // Firestore Real-time Sync & Seeding
  useEffect(() => {
    setLoading(true);
    let groupsLoaded = false;
    let idolsLoaded = false;
    const checkLoading = () => {
      if (groupsLoaded && idolsLoaded) setLoading(false);
    };

    const unsubGroups = onSnapshot(collection(db, 'groups'),
      (snap) => {
        const data = snap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        setRawGroups(data);
        groupsLoaded = true;
        checkLoading();
        setDbError(null);
      },
      (error) => {
        console.error("Firestore groups error:", error);
        setDbError("Firestore access denied. Please check your security rules or ensure the database is initialized.");
        groupsLoaded = true;
        checkLoading();
      }
    );

    const unsubIdols = onSnapshot(collection(db, 'idols'),
      (snap) => {
        const data = snap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        setRawIdols(data);
        idolsLoaded = true;
        checkLoading();
        setDbError(null);
      },
      (error) => {
        console.error("Firestore idols error:", error);
        setDbError("Firestore access denied. Please check your security rules or ensure the database is initialized.");
        idolsLoaded = true;
        checkLoading();
      }
    );

    return () => {
      unsubGroups();
      unsubIdols();
    };
  }, []);

  useEffect(() => {
    const unsubCompanies = onSnapshot(collection(db, 'companies'),
      (snap) => {
        const data = snap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        setRawCompanies(data);
      },
      () => setRawCompanies([])
    );
    return () => unsubCompanies();
  }, []);

  const companies = useMemo(() => rawCompanies.filter(c => !c.deleted && !c.pendingDeletion), [rawCompanies]);

  const groups = useMemo(() => {
    return rawGroups
      .filter(g => !g.deleted && !g.pendingDeletion)
      .map(group => ({
        ...group,
        isFavorite: user ? (group.favoritedBy || []).includes(user.uid) : false
      }));
  }, [rawGroups, user]);

  const idols = useMemo(() => {
    const groupMap = new Map(rawGroups.map(g => [g.id, g]));
    return rawIdols
      .filter(i => !i.deleted && !i.pendingDeletion)
      .map(idol => ({
        ...idol,
        isFavorite: user ? (idol.favoritedBy || []).includes(user.uid) : false,
        memberCount: idol.groupId ? (groupMap.get(idol.groupId)?.members?.length || 0) : 0,
      }));
  }, [rawIdols, rawGroups, user]);

  const filteredGroups = useMemo(() => {
    return groups
      .filter(g => !filters.company || (g.company || '').split(' (')[0] === filters.company)
      .sort((a, b) => {
        if (a.isFavorite && !b.isFavorite) return -1;
        if (!a.isFavorite && b.isFavorite) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [groups, filters.company]);

  const groupCompanies = useMemo(() => {
    const fromGroups = groups.map(g => (g.company || '').split(' (')[0]);
    const fromIdols = idols.map(i => (i.company || '').split(' (')[0]);
    return [...new Set([...fromGroups, ...fromIdols])].filter(Boolean).sort();
  }, [groups, idols]);

  // Navigation Scroll Fix
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  // Handlers
  const handleAddClick = (initialData) => {
    const data = (initialData && initialData.nativeEvent) ? null : initialData;
    setSelectedIdol(data || null);
    setModalMode('create');
    setModalOpen(true);
  };

  const handleAddGroupClick = () => {
    setGroupModalOpen(true);
  };

  const handleSaveGroup = async (groupData) => {
    try {
      if (!isAdmin) {
        const result = await submitPendingGroup(groupData, user);
        if (result.success) {
          setConfirmModal({
            isOpen: true,
            title: 'Submission Received',
            message: 'Your group has been submitted for admin approval. We will notify you once it is reviewed.',
            type: 'success',
            singleButton: true,
            confirmText: 'OK'
          });
          setGroupModalOpen(false);
        } else {
          setConfirmModal({
            isOpen: true,
            title: 'Submission Failed',
            message: 'Failed to submit group: ' + result.error,
            type: 'danger',
            singleButton: true,
            confirmText: 'Close'
          });
        }
        return;
      }

      const { members: memberIds, ...restGroupData } = groupData;

      // Create ID from name (slugify)
      const groupId = restGroupData.name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      const groupRef = doc(db, 'groups', groupId);

      await setDoc(groupRef, {
        ...restGroupData,
        companyLower: (restGroupData.company || '').trim().toLowerCase(),
        createdAt: new Date().toISOString(),
        members: memberIds || []
      });

      if (user) {
        await logAudit({
          action: 'create',
          targetType: 'group',
          targetId: groupId,
          user: user,
          details: { name: restGroupData.name }
        });
      }

      if (memberIds && memberIds.length > 0) {
        const batch = writeBatch(db);
        memberIds.forEach(idolId => {
          const idolRef = doc(db, 'idols', idolId);
          batch.update(idolRef, {
            groupId: groupRef.id,
            group: restGroupData.name
          });
        });
        await batch.commit();
      }

      setGroupModalOpen(false);
    } catch (err) {
      console.error("Error adding group: ", err);
      setConfirmModal({
        isOpen: true,
        title: 'Error',
        message: "Failed to add group",
        type: 'danger',
        singleButton: true,
        confirmText: 'Close'
      });
    }
  };

  const handleCardClick = (idol) => {
    setSelectedIdol(idol);
    setModalMode('view');
    setModalOpen(true);
  };

  const handleEditIdol = (idol) => {
    setSelectedIdol(idol);
    setModalMode('edit');
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
  };

  const handleSave = async (idolData) => {
    try {
      let data = { ...idolData };
      if (!data.company && groups?.length) {
        const g = data.groupId
          ? groups.find(gr => gr.id === data.groupId)
          : groups.find(gr => (gr.name || '').toLowerCase() === (data.group || '').trim().toLowerCase());
        if (g?.company) data.company = g.company;
      }
      const timestamp = new Date().toISOString();
      if (modalMode === 'create') {
        const newIdol = {
          ...data,
          companyLower: (data.company || '').trim().toLowerCase(),
          soloCompanyLower: (data.soloCompany || '').trim().toLowerCase(),
          likes: 0,
          isFavorite: false,
          createdAt: timestamp,
          updatedAt: timestamp
        };

        if (!isAdmin) {
          const result = await submitPendingIdol(newIdol, user);
          if (result.success) {
            setConfirmModal({
              isOpen: true,
              title: 'Submission Received',
              message: 'Your idol has been submitted for admin approval. We will notify you once it is reviewed.',
              type: 'success',
              singleButton: true,
              confirmText: 'OK'
            });
            setModalOpen(false);
          } else {
            setConfirmModal({
              isOpen: true,
              title: 'Submission Failed',
              message: 'Failed to submit idol: ' + result.error,
              type: 'danger',
              singleButton: true,
              confirmText: 'Close'
            });
          }
          return;
        }

        // Create ID from Stage Name (slugify)
        const idolId = newIdol.name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        const idolRef = doc(db, 'idols', idolId);
        await setDoc(idolRef, newIdol);

        if (user) {
          await logAudit({
            action: 'create',
            targetType: 'idol',
            targetId: idolId,
            user: user,
            details: { name: newIdol.name }
          });
        }

        setModalOpen(false);
      } else if (selectedIdol?.id) {
        if (!isAdmin) {
          const reason = prompt('Please explain why you are making these changes (required):');
          if (!reason) return; // Cancel if no reason

          // Calculate changes
          const changes = {};
          Object.keys(idolData).forEach(key => {
            if (JSON.stringify(idolData[key]) !== JSON.stringify(selectedIdol[key])) {
              changes[key] = { old: selectedIdol[key] || null, new: idolData[key] };
            }
          });

          if (Object.keys(changes).length === 0) {
            setConfirmModal({
              isOpen: true,
              title: 'No Changes',
              message: 'No changes detected.',
              type: 'info',
              singleButton: true,
              confirmText: 'OK'
            });
            return;
          }

          const result = await submitEditRequest('idol', selectedIdol.id, selectedIdol.name, changes, reason, user);
          if (result.success) {
            setConfirmModal({
              isOpen: true,
              title: 'Request Submitted',
              message: 'Your edit request has been submitted for approval.',
              type: 'success',
              singleButton: true,
              confirmText: 'OK'
            });
            setModalOpen(false);
          } else {
            setConfirmModal({
              isOpen: true,
              title: 'Request Failed',
              message: 'Failed to submit request: ' + result.error,
              type: 'danger',
              singleButton: true,
              confirmText: 'Close'
            });
          }
          return;
        }

        const idolRef = doc(db, 'idols', selectedIdol.id);

        const changes = {};
        let hasChanges = false;
        Object.keys(data).forEach(key => {
          if (['id', 'createdAt', 'updatedAt', 'likes', 'isFavorite'].includes(key)) return;
          const newValue = data[key];
          const oldValue = selectedIdol[key];
          if (JSON.stringify(newValue) !== JSON.stringify(oldValue)) {
            changes[key] = { from: oldValue ?? null, to: newValue };
            hasChanges = true;
          }
        });

        // Firestore ไม่รับ undefined — เอา key ที่ value เป็น undefined ออก
        const payload = {
          ...data,
          companyLower: (data.company || '').trim().toLowerCase(),
          soloCompanyLower: (data.soloCompany || '').trim().toLowerCase(),
          updatedAt: timestamp
        };
        Object.keys(payload).forEach((k) => {
          if (payload[k] === undefined) delete payload[k];
        });
        await updateDoc(idolRef, payload);

        try {
          if (hasChanges && user) {
            await logAudit({
              action: 'update',
              targetType: 'idol',
              targetId: selectedIdol.id,
              user: user,
              details: { changes }
            });
          }
        } catch (auditErr) {
          console.warn("Failed to create audit log:", auditErr);
        }
      }
    } catch (err) {
      console.error("Save error:", err);
      if (err.code === 'permission-denied') {
        setConfirmModal({
          isOpen: true,
          title: 'Permission Denied',
          message: "You do not have access to modify this data.",
          type: 'danger',
          singleButton: true,
          confirmText: 'Close'
        });
      } else {
        setConfirmModal({
          isOpen: true,
          title: 'Error',
          message: "Failed to save data: " + err.message,
          type: 'danger',
          singleButton: true,
          confirmText: 'Close'
        });
      }
    }
  };

  const handleDelete = async (id) => {
    const idol = idols.find(i => i.id === id) || selectedIdol;
    const name = idol?.name || 'Idol';
    setConfirmModal({
      isOpen: true,
      title: 'ส่งคำขอลบศิลปิน',
      message: `ส่งคำขอลบ "${name}" ใช่หรือไม่? รายการจะหายจากหน้ารายการและรอการอนุมัติจากแอดมิน (ต้องใส่รหัสผ่านเพื่อยืนยันการลบ)`,
      confirmText: 'ส่งคำขอ',
      type: 'danger',
      showReasonInput: true,
      reasonValue: '',
      onReasonChange: (v) => setConfirmModal(prev => ({ ...prev, reasonValue: v })),
      onConfirm: async (reason) => {
        try {
          const result = await submitDeleteRequest('idol', id, name, user, reason);
          if (result.success) {
            setModalOpen(false);
            toast.success('ส่งคำขอลบแล้ว รอการอนุมัติจากแอดมิน');
            if (isAdmin) navigate('/admin/submissions?tab=deletions');
          } else {
            toast.error(result.error || 'ส่งคำขอลบไม่สำเร็จ');
          }
        } catch (err) {
          console.error("Delete request error:", err);
          toast.error(err?.message || 'ส่งคำขอลบไม่สำเร็จ');
        }
      }
    });
  };

  const handleFavoriteIdol = async (id) => {
    if (!user) {
      setConfirmModal({
        isOpen: true,
        title: 'Login Required',
        message: 'Please log in to favorite idols.',
        type: 'info',
        singleButton: true,
        confirmText: 'OK'
      });
      return;
    }
    let idol = idols.find(i => i.id === id);
    if (!idol) {
      try {
        const snap = await getDoc(doc(db, 'idols', id));
        if (!snap.exists()) return;
        idol = { id: snap.id, ...snap.data() };
      } catch {
        return;
      }
    }
    try {
      const idolRef = doc(db, 'idols', id);
      const isCurrentlyFavorite = (idol.favoritedBy || []).includes(user.uid);
      await updateDoc(idolRef, {
        favoritedBy: isCurrentlyFavorite ? arrayRemove(user.uid) : arrayUnion(user.uid)
      });
    } catch (err) {
      console.error("Favorite idol error:", err);
    }
  };

  const handleFavoriteGroup = async (groupId) => {
    if (!user) {
      setConfirmModal({
        isOpen: true,
        title: 'Login Required',
        message: 'Please log in to favorite groups.',
        type: 'info',
        singleButton: true,
        confirmText: 'OK'
      });
      return;
    }
    const group = groups.find(g => g.id === groupId);
    if (!group) return;
    try {
      const groupRef = doc(db, 'groups', groupId);
      const isCurrentlyFavorite = (group.favoritedBy || []).includes(user.uid);
      await updateDoc(groupRef, {
        favoritedBy: isCurrentlyFavorite ? arrayRemove(user.uid) : arrayUnion(user.uid)
      });
    } catch (err) {
      console.error("Favorite group error:", err);
    }
  };

  const handleGroupClick = (groupId) => {
    navigate(`/group/${groupId}`);
    setModalOpen(false);
  };

  const handleUpdateGroup = async (groupId, data) => {
    try {
      const groupRef = doc(db, 'groups', groupId);
      const updateData = {
        ...data,
        ...(data.company !== undefined && { companyLower: (data.company || '').trim().toLowerCase() })
      };
      await updateDoc(groupRef, updateData);

      if (user) {
        // Calculate changes if possible, or just log the update
        const group = groups.find(g => g.id === groupId);
        const changes = {};
        if (group) {
          Object.keys(data).forEach(key => {
            if (JSON.stringify(data[key]) !== JSON.stringify(group[key])) {
              changes[key] = { from: group[key] || null, to: data[key] };
            }
          });
        }

        await logAudit({
          action: 'update',
          targetType: 'group',
          targetId: groupId,
          user: user,
          details: { changes: Object.keys(changes).length > 0 ? changes : data }
        });
      }
    } catch (err) {
      console.error("Group update error:", err);
      setConfirmModal({
        isOpen: true,
        title: 'Update Failed',
        message: "Failed to update group: " + err.message,
        type: 'danger',
        singleButton: true,
        confirmText: 'Close'
      });
    }
  };

  const handleDeleteGroup = async (groupId) => {
    if (!isAdmin) return;
    const group = groups.find(g => g.id === groupId);
    const name = group?.name || 'Group';
    setConfirmModal({
      isOpen: true,
      title: 'ส่งคำขอลบกลุ่ม',
      message: `ส่งคำขอลบ "${name}" ใช่หรือไม่? รายการจะหายจากหน้ารายการและรอการอนุมัติจากแอดมิน (ต้องใส่รหัสผ่านเพื่อยืนยันการลบ)`,
      confirmText: 'ส่งคำขอ',
      type: 'danger',
      showReasonInput: true,
      reasonValue: '',
      onReasonChange: (v) => setConfirmModal(prev => ({ ...prev, reasonValue: v })),
      onConfirm: async (reason) => {
        try {
          const result = await submitDeleteRequest('group', groupId, name, user, reason);
          if (result.success) {
            navigate('/');
            toast.success('ส่งคำขอลบแล้ว รอการอนุมัติจากแอดมิน');
          } else {
            toast.error(result.error || 'ส่งคำขอลบไม่สำเร็จ');
          }
        } catch (err) {
          console.error("Delete group request error:", err);
          toast.error(err?.message || 'ส่งคำขอลบไม่สำเร็จ');
        }
      }
    });
  };


  const handleMemberClick = (member) => {
    setSelectedIdol(member);
    setModalMode('view');
    setModalOpen(true);
  };

  const handleNotificationClick = (notification) => {
    if (notification.type === 'admin_alert') {
      if (isAdmin) {
        // คำขอลบ: แค่เด้งแจ้งเตือน ไม่พาไปหน้า (เผื่อแอดมินกำลังเพิ่มข้อมูลอยู่)
        if (notification.targetType === 'delete_request') {
          return;
        }
        let tab = 'idols';
        if (notification.targetType === 'group') tab = 'groups';
        else if (notification.targetType === 'edit_request') tab = 'edits';
        navigate(`/admin/submissions?tab=${tab}`);
      }
      return;
    }

    if (notification.targetType === 'group') {
      navigate(`/group/${notification.targetId}`);
    } else if (notification.targetType === 'idol') {
      navigate(`/idol/${notification.targetId}`);
    } else if (notification.targetType === 'user' && notification.targetId) {
      navigate(`/u/${notification.targetId}`);
    }
  };

  const handleLogoutRequest = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Confirm Logout',
      message: 'Are you sure you want to sign out of your account?',
      onConfirm: () => {
        logout();
        navigate('/');
      },
      confirmText: 'Logout',
      confirmButtonClass: 'bg-brand-pink text-white hover:bg-brand-pink/90 shadow-lg shadow-brand-pink/20'
    });
  };

  return (
    <div className={cn(
      "min-h-screen transition-colors duration-500 font-sans selection:bg-brand-pink/30 relative",
      theme === 'dark' ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900"
    )}>
      <PageViewLogger />
      {/* Dynamic Background Effects */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className={cn(
          "absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none"
        )} />

        <div className={cn(
          "absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full blur-3xl transition-colors duration-500",
          theme === 'dark' ? "bg-brand-purple/20" : "bg-brand-purple/10"
        )} />

        <div className={cn(
          "absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full blur-3xl transition-colors duration-500",
          theme === 'dark' ? "bg-brand-pink/10" : "bg-brand-pink/5"
        )} />
      </div>

      <Navbar
        onAddClick={handleAddClick}
        onAddGroupClick={handleAddGroupClick}
        onAddCompanyClick={() => setCompanyModalOpen(true)}
        onLoginClick={() => navigate('/login')}
        onProfileClick={() => {
          const u = (user?.username || '').toLowerCase().trim();
          if (u) {
            navigate(`/u/${u}`);
            return;
          }
          navigate('/profile');
        }}
        onHomeClick={() => navigate('/')}
        onFavoritesClick={() => navigate('/favorites')}
        onNotificationClick={handleNotificationClick}
        onManageUsersClick={() => navigate('/admin/users')}
        onManageCompaniesClick={() => navigate('/admin/companies')}
        onManageReportsClick={() => navigate('/admin/reports')}
        onDashboardClick={() => navigate('/admin/dashboard')}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onLogoutRequest={handleLogoutRequest}
      />

      {dbError && (
        <div className="max-w-7xl mx-auto px-4 pt-8">
          <div className="bg-red-500/10 border border-red-500/20 rounded-3xl p-6 text-center">
            <p className="text-red-500 font-black uppercase tracking-widest text-[10px] mb-2">System Alert: Database Connectivity</p>
            <p className="text-slate-900 dark:text-white text-sm font-bold mb-4">{dbError}</p>
            <p className="text-[10px] text-slate-500 uppercase font-bold mb-4">💡 Tip: Make sure you have created the 'Firestore Database' in your Firebase Console and applied the security rules.</p>
          </div>
        </div>
      )}


      <main className="container mx-auto px-4 py-8 relative z-10">
        <Suspense fallback={<PageLoader />}>
          <Routes location={location} key={location.pathname}>
              <Route path="/" element={
                <motion.div
                  key="landing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <GroupSelection
                    groups={filteredGroups}
                    idols={idols}
                    companies={groupCompanies}
                    selectedCompany={filters.company}
                    onSelectCompany={(company) => setFilters(prev => ({ ...prev, company }))}
                    onSelectGroup={handleGroupClick}
                    onSelectIdol={handleCardClick}
                    onLikeIdol={handleFavoriteIdol}
                    onFavoriteGroup={handleFavoriteGroup}
                    loading={loading}
                    searchTerm={searchTerm}
                  />
                </motion.div>
              } />

              <Route path="/login" element={
                <motion.div
                  key="login"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                >
                  <LoginPage
                    onNavigate={(view) => navigate(`/${view}`)}
                    onLoginSuccess={() => navigate('/')}
                  />
                </motion.div>
              } />

              <Route path="/register" element={
                <motion.div
                  key="register"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                >
                  <RegisterPage
                    onNavigate={(view) => navigate(`/${view}`)}
                    onRegisterSuccess={() => navigate('/profile')}
                  />
                </motion.div>
              } />

              <Route path="/forgot-password" element={
                <motion.div
                  key="forgot-password"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                >
                  <ForgotPasswordPage
                    onNavigate={(view) => navigate(`/${view}`)}
                  />
                </motion.div>
              } />

              <Route path="/profile" element={
                <motion.div
                  key="profile"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <ProfilePage
                    onBack={() => navigate('/')}
                    idols={idols}
                    groups={groups}
                    onSelectIdol={handleCardClick}
                    onFavoriteIdol={handleFavoriteIdol}
                    onEditIdol={handleEditIdol}
                  />
                </motion.div>
              } />

              <Route path="/favorites" element={
                <motion.div
                  key="favorites"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <FavoritesPage
                    idols={idols}
                    groups={groups}
                    onBack={() => navigate('/')}
                    onSelectIdol={handleCardClick}
                    onSelectGroup={handleGroupClick}
                    onFavoriteIdol={handleFavoriteIdol}
                    onFavoriteGroup={handleFavoriteGroup}
                    onEditIdol={handleEditIdol}
                  />
                </motion.div>
              } />

              <Route
                path="/idol/:idolId/biography"
                element={
                  <motion.div
                    key="idol-biography"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                  >
                    <IdolBiographyPage />
                  </motion.div>
                }
              />
              <Route
                path="/idol/:idolId"
                element={
                  <motion.div
                    key="idol-detail"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                  >
                    <IdolDetailPage />
                  </motion.div>
                }
              />

              <Route
                path="/company/:companyName"
                element={
                  <motion.div
                    key="company"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <CompanyDetailPage />
                  </motion.div>
                }
              />

              <Route
                path="/u/:username"
                element={
                  <motion.div
                    key="public-profile"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                  >
                    <PublicProfilePage
                      idols={idols}
                      groups={groups}
                      onSelectIdol={handleCardClick}
                      onFavoriteIdol={handleFavoriteIdol}
                      onEditIdol={handleEditIdol}
                    />
                  </motion.div>
                }
              />

              <Route
                path="/admin"
                element={
                  <RequireAdmin>
                    <motion.div
                      key="admin-management"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                    >
                      <AdminManagement onBack={() => navigate('/')} />
                    </motion.div>
                  </RequireAdmin>
                }
              />

              <Route
                path="/admin/users"
                element={
                  <RequireAdmin>
                    <motion.div
                      key="admin-users"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                    >
                      <AdminUserManagement onBack={() => navigate('/admin')} />
                    </motion.div>
                  </RequireAdmin>
                }
              />

              <Route
                path="/admin/companies"
                element={
                  <RequireAdmin>
                    <motion.div
                      key="admin-companies"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                    >
                      <CompanyManagement onBack={() => navigate('/admin')} />
                    </motion.div>
                  </RequireAdmin>
                }
              />

              <Route
                path="/admin/dashboard"
                element={
                  <RequireAdmin>
                    <motion.div
                      key="admin-dashboard"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                    >
                      <AdminDashboard onBack={() => navigate('/admin')} />
                    </motion.div>
                  </RequireAdmin>
                }
              />

              <Route
                path="/admin/awards"
                element={
                  <RequireAdmin>
                    <motion.div
                      key="admin-awards"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                    >
                      <AdminAwardManagement onBack={() => navigate('/admin')} />
                    </motion.div>
                  </RequireAdmin>
                }
              />

              <Route
                path="/admin/submissions"
                element={
                  <RequireAdmin>
                    <AdminSubmissionsRoute />
                  </RequireAdmin>
                }
              />

              <Route
                path="/admin/audit-logs"
                element={
                  <RequireAdmin>
                    <motion.div
                      key="admin-audit-logs"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                    >
                      <AdminAuditLogs onBack={() => navigate('/admin')} />
                    </motion.div>
                  </RequireAdmin>
                }
              />

              <Route
                path="/admin/reports"
                element={
                  <RequireAdmin>
                    <motion.div
                      key="admin-reports"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                    >
                      <AdminReports onBack={() => navigate('/admin')} />
                    </motion.div>
                  </RequireAdmin>
                }
              />

              <Route path="/group/:groupId" element={<GroupRouteWrapper groups={groups} idols={idols} handleMemberClick={handleMemberClick} onUpdateGroup={handleUpdateGroup} onDeleteGroup={handleDeleteGroup} navigate={navigate} onSearch={setSearchTerm} allIdols={idols} onGroupClick={handleGroupClick} onFavoriteIdol={handleFavoriteIdol} onEditIdol={handleEditIdol} />} />
          </Routes>
        </Suspense>
      </main>

      <Suspense fallback={null}>
        <IdolModal
          isOpen={modalOpen}
          mode={modalMode}
          idol={selectedIdol}
          idols={idols}
          groups={groups}
          onClose={handleCloseModal}
          onSave={handleSave}
          onDelete={handleDelete}
          onLike={handleFavoriteIdol}
          onGroupClick={handleGroupClick}
          onIdolClick={handleCardClick}
        />
      </Suspense>

      <Suspense fallback={null}>
        <GroupModal
          isOpen={groupModalOpen}
          onClose={() => setGroupModalOpen(false)}
          onSave={handleSaveGroup}
          idols={idols}
          onAddIdol={handleAddClick}
        />
      </Suspense>

      <Suspense fallback={null}>
        <CompanyModal
          isOpen={companyModalOpen}
          onClose={() => setCompanyModalOpen(false)}
          initialData={{ isNew: true }}
          onSave={(data) => {
            setCompanyModalOpen(false);
            navigate(`/company/${encodeURIComponent(data.name)}`);
          }}
        />
      </Suspense>

      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        confirmButtonClass={confirmModal.confirmButtonClass}
        singleButton={confirmModal.singleButton}
        type={confirmModal.type}
        showReasonInput={confirmModal.showReasonInput}
        reasonValue={confirmModal.reasonValue ?? ''}
        onReasonChange={confirmModal.onReasonChange}
        reasonPlaceholder={confirmModal.reasonPlaceholder}
      />
      <AnimatePresence>
        {isAdminDashboardOpen && isAdmin && (
          <Suspense fallback={<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50"><Loader2 className="animate-spin text-white" /></div>}>
            <AdminSubmissionDashboard
              onClose={() => setIsAdminDashboardOpen(false)}
              initialTab={adminDashboardInitialTab}
            />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  );
}

function AdminSubmissionsRoute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'idols';
  const validTab = ['idols', 'groups', 'edits', 'deletions'].includes(tab) ? tab : 'idols';
  return (
    <motion.div
      key="admin-submissions"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
    >
      <AdminSubmissionDashboard onBack={() => navigate('/admin')} initialTab={validTab} />
    </motion.div>
  );
}

function GroupRouteWrapper({ groups, idols, handleMemberClick, onUpdateGroup, onDeleteGroup, navigate, onSearch, allIdols, onGroupClick, onFavoriteIdol, onEditIdol }) {
  const { groupId } = useParams();
  const group = groups.find(g => g.id === groupId);
  const members = idols.filter(i => i.groupId === groupId);

  return (
    <motion.div
      key={`group-${groupId}`}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
    >
      <GroupPage
        group={group}
        members={members}
        onBack={() => navigate('/')}
        onMemberClick={handleMemberClick}
        onUpdateGroup={onUpdateGroup}
        onDeleteGroup={onDeleteGroup}
        onSearch={onSearch}
        allIdols={allIdols}
        onGroupClick={onGroupClick}
        onFavoriteMember={onFavoriteIdol}
        onEditMember={onEditIdol}
      />
    </motion.div>
  );
}

function App() {
  return (
    <HelmetProvider>
      <Router>
        <ThemeProvider>
          <LanguageProvider>
            <ConfirmProvider>
              <AuthProvider>
                <ToastProvider>
                  <ErrorBoundary>
                    <AppContent />
                  </ErrorBoundary>
                </ToastProvider>
              </AuthProvider>
            </ConfirmProvider>
          </LanguageProvider>
        </ThemeProvider>
      </Router>
    </HelmetProvider>
  );
}

export default App;
