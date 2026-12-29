import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Briefcase,
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  FolderKanban,
  Globe,
  Layers,
  Layout,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Shield,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../firebase';
import { usePortfolioData } from '../context/PortfolioDataContext';
import {
  createProject,
  createService,
  deleteMessage,
  deleteProject,
  deleteService,
  fetchMessagesFromFirestore,
  seedInitialPortfolio,
  updateMessageStatus,
  updateProject,
  updateService,
} from '../lib/firestoreService';
import {
  resolveProjectThumbnail,
  THUMBNAIL_PRESETS,
} from '../lib/projectThumbnails';
import {
  ContactMessage,
  MessageStatus,
  PageId,
  Project,
  SERVICE_ICON_OPTIONS,
  Service,
} from '../types';

interface AdminPanelProps {
  onNavigate: (page: PageId) => void;
}

type AdminTab = 'projects' | 'services' | 'messages';

function renderServiceIcon(name: string, className = 'w-5 h-5') {
  switch (name) {
    case 'Code2':
      return <Code2 className={className} />;
    case 'Layout':
      return <Layout className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    case 'BarChart3':
      return <BarChart3 className={className} />;
    case 'Globe':
      return <Globe className={className} />;
    case 'Smartphone':
      return <Smartphone className={className} />;
    case 'Database':
      return <Database className={className} />;
    case 'Rocket':
      return <Rocket className={className} />;
    case 'Shield':
      return <Shield className={className} />;
    case 'Cpu':
      return <Cpu className={className} />;
    case 'Palette':
      return <Palette className={className} />;
    case 'Layers':
      return <Layers className={className} />;
    default:
      return <Code2 className={className} />;
  }
}

function formatReadableError(err: unknown): string {
  if (!(err instanceof Error)) return 'Something went wrong. Please try again.';
  try {
    const parsed = JSON.parse(err.message);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied by Firestore rules. Ensure you are signed in with the verified admin account.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message;
}

function formatTimestamp(date?: Date | null): string {
  if (!date) return 'Just now';
  try {
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toISOString();
  }
}

interface ProjectFormState {
  name: string;
  tagline: string;
  category: string;
  designTheme: string;
  description: string;
  longDescription: string;
  thumbnailMode: 'preset' | 'url';
  thumbnailPreset: string;
  thumbnailUrl: string;
  technologiesText: string;
  liveDemoUrl: string;
  client: string;
  year: string;
  status: string;
  highlightsText: string;
  order: number;
  isLiveUrlPending: boolean;
}

function emptyProjectForm(nextOrder: number): ProjectFormState {
  return {
    name: '',
    tagline: '',
    category: 'Website Development',
    designTheme: '',
    description: '',
    longDescription: '',
    thumbnailMode: 'url',
    thumbnailPreset: THUMBNAIL_PRESETS[0]?.key || '',
    thumbnailUrl: '',
    technologiesText: 'React, CSS, JavaScript, Responsive Design',
    liveDemoUrl: '',
    client: '',
    year: String(new Date().getFullYear()),
    status: 'Live & Operational',
    highlightsText: '',
    order: nextOrder,
    isLiveUrlPending: false,
  };
}

function projectToForm(project: Project): ProjectFormState {
  const isPreset = project.thumbnail.startsWith('preset:');
  return {
    name: project.name,
    tagline: project.tagline,
    category: project.category,
    designTheme: project.designTheme || '',
    description: project.description,
    longDescription: project.longDescription,
    thumbnailMode: isPreset ? 'preset' : 'url',
    thumbnailPreset: isPreset
      ? project.thumbnail
      : THUMBNAIL_PRESETS[0]?.key || '',
    thumbnailUrl: isPreset ? '' : project.thumbnail,
    technologiesText: project.technologies.join(', '),
    liveDemoUrl: project.liveDemoUrl,
    client: project.client,
    year: project.year,
    status: project.status,
    highlightsText: project.highlights.join('\n'),
    order: project.order ?? 0,
    isLiveUrlPending: Boolean(project.isLiveUrlPending),
  };
}

interface ServiceFormState {
  title: string;
  shortDesc: string;
  fullDesc: string;
  iconName: string;
  deliverablesText: string;
  order: number;
}

function emptyServiceForm(nextOrder: number): ServiceFormState {
  return {
    title: '',
    shortDesc: '',
    fullDesc: '',
    iconName: 'Code2',
    deliverablesText: '',
    order: nextOrder,
  };
}

function serviceToForm(service: Service): ServiceFormState {
  return {
    title: service.title,
    shortDesc: service.shortDesc,
    fullDesc: service.fullDesc,
    iconName: service.iconName || 'Code2',
    deliverablesText: service.deliverables.join('\n'),
    order: service.order ?? 0,
  };
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onNavigate }) => {
  const {
    authReady,
    user,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    firestoreProjects,
    firestoreServices,
    isLoadingCatalog,
    refreshCatalog,
  } = usePortfolioData();

  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Toast / feedback banner
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  // Messages state (fetched only when authorized admin)
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [messageFilter, setMessageFilter] = useState<'all' | MessageStatus>('all');
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);

  // Inline reply composer state
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  // Seeding state
  const [isSeeding, setIsSeeding] = useState(false);

  // Inline delete confirmations (never use window.confirm)
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);
  const [confirmDeleteServiceId, setConfirmDeleteServiceId] = useState<string | null>(null);
  const [confirmDeleteMessageId, setConfirmDeleteMessageId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Project modal state
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectForm, setProjectForm] = useState<ProjectFormState>(() => emptyProjectForm(0));
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [projectFormError, setProjectFormError] = useState<string | null>(null);

  // Service modal state
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceForm, setServiceForm] = useState<ServiceFormState>(() => emptyServiceForm(0));
  const [isSavingService, setIsSavingService] = useState(false);
  const [serviceFormError, setServiceFormError] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoadingMessages(true);
    setMessagesError(null);
    try {
      const list = await fetchMessagesFromFirestore();
      setMessages(list);
    } catch (err) {
      setMessagesError(formatReadableError(err));
    } finally {
      setIsLoadingMessages(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadMessages();
    } else if (authReady && !isAdmin) {
      setMessages([]);
    }
  }, [authReady, isAdmin, loadMessages]);

  const unreadCount = useMemo(
    () => messages.filter((m) => m.status === 'new').length,
    [messages]
  );

  const filteredMessages = useMemo(() => {
    if (messageFilter === 'all') return messages;
    return messages.filter((m) => m.status === messageFilter);
  }, [messages, messageFilter]);

  const handleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatReadableError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setMessages([]);
      setNotice(null);
    } catch (err) {
      showNotice('error', formatReadableError(err));
    }
  };

  const handleRefreshAll = async () => {
    await Promise.all([refreshCatalog(), loadMessages()]);
    showNotice('success', 'Data refreshed from Firestore.');
  };

  const handleSeedDefaults = async () => {
    setIsSeeding(true);
    try {
      const result = await seedInitialPortfolio();
      await refreshCatalog();
      if (result.projectsAdded === 0 && result.servicesAdded === 0) {
        showNotice('success', 'All default projects and services are already imported.');
      } else {
        showNotice(
          'success',
          `Imported ${result.projectsAdded} project(s) and ${result.servicesAdded} service(s) into Firestore.`
        );
      }
    } catch (err) {
      showNotice('error', formatReadableError(err));
    } finally {
      setIsSeeding(false);
    }
  };

  // ---------- Project Handlers ----------

  const openAddProject = () => {
    setEditingProjectId(null);
    setProjectForm(emptyProjectForm(firestoreProjects.length));
    setProjectFormError(null);
    setIsProjectModalOpen(true);
  };

  const openEditProject = (project: Project) => {
    setEditingProjectId(project.id);
    setProjectForm(projectToForm(project));
    setProjectFormError(null);
    setIsProjectModalOpen(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjectFormError(null);
    setIsSavingProject(true);
    try {
      const thumbnail =
        projectForm.thumbnailMode === 'preset'
          ? projectForm.thumbnailPreset
          : projectForm.thumbnailUrl.trim();

      const technologies = projectForm.technologiesText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const highlights = projectForm.highlightsText
        .split('\n')
        .map((h) => h.trim())
        .filter(Boolean);

      const input = {
        name: projectForm.name,
        tagline: projectForm.tagline,
        category: projectForm.category,
        designTheme: projectForm.designTheme,
        description: projectForm.description,
        longDescription: projectForm.longDescription,
        thumbnail,
        technologies,
        liveDemoUrl: projectForm.liveDemoUrl,
        client: projectForm.client,
        year: projectForm.year,
        status: projectForm.status,
        highlights,
        order: Number(projectForm.order) || 0,
        isLiveUrlPending: projectForm.isLiveUrlPending,
      };

      if (editingProjectId) {
        await updateProject(editingProjectId, input);
        showNotice('success', `Updated project "${input.name.trim()}".`);
      } else {
        await createProject(input);
        showNotice('success', `Added project "${input.name.trim()}".`);
      }

      setIsProjectModalOpen(false);
      await refreshCatalog();
    } catch (err) {
      setProjectFormError(formatReadableError(err));
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleConfirmDeleteProject = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteProject(id);
      setConfirmDeleteProjectId(null);
      await refreshCatalog();
      showNotice('success', 'Project deleted from Firestore.');
    } catch (err) {
      showNotice('error', formatReadableError(err));
    } finally {
      setDeletingId(null);
    }
  };

  // ---------- Service Handlers ----------

  const openAddService = () => {
    setEditingServiceId(null);
    setServiceForm(emptyServiceForm(firestoreServices.length));
    setServiceFormError(null);
    setIsServiceModalOpen(true);
  };

  const openEditService = (service: Service) => {
    setEditingServiceId(service.id);
    setServiceForm(serviceToForm(service));
    setServiceFormError(null);
    setIsServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    setServiceFormError(null);
    setIsSavingService(true);
    try {
      const deliverables = serviceForm.deliverablesText
        .split('\n')
        .map((d) => d.trim())
        .filter(Boolean);

      const input = {
        title: serviceForm.title,
        shortDesc: serviceForm.shortDesc,
        fullDesc: serviceForm.fullDesc,
        iconName: serviceForm.iconName,
        deliverables,
        order: Number(serviceForm.order) || 0,
      };

      if (editingServiceId) {
        await updateService(editingServiceId, input);
        showNotice('success', `Updated service "${input.title.trim()}".`);
      } else {
        await createService(input);
        showNotice('success', `Added service "${input.title.trim()}".`);
      }

      setIsServiceModalOpen(false);
      await refreshCatalog();
    } catch (err) {
      setServiceFormError(formatReadableError(err));
    } finally {
      setIsSavingService(false);
    }
  };

  const handleConfirmDeleteService = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteService(id);
      setConfirmDeleteServiceId(null);
      await refreshCatalog();
      showNotice('success', 'Service deleted from Firestore.');
    } catch (err) {
      showNotice('error', formatReadableError(err));
    } finally {
      setDeletingId(null);
    }
  };

  // ---------- Message Handlers ----------

  const handleUpdateMessageStatus = async (id: string, status: MessageStatus) => {
    try {
      await updateMessageStatus(id, status);
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status, updatedAt: new Date() } : m))
      );
      showNotice('success', `Message marked as ${status}.`);
    } catch (err) {
      showNotice('error', formatReadableError(err));
    }
  };

  const handleConfirmDeleteMessage = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteMessage(id);
      setConfirmDeleteMessageId(null);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      showNotice('success', 'Message deleted.');
    } catch (err) {
      showNotice('error', formatReadableError(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopySenderEmail = (id: string, email: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmailId(id);
    window.setTimeout(() => {
      setCopiedEmailId((prev) => (prev === id ? null : prev));
    }, 2000);
  };

  const handleOpenReply = (msg: ContactMessage) => {
    if (replyingToId === msg.id) {
      setReplyingToId(null);
      setReplyError(null);
      return;
    }
    setReplyingToId(msg.id);
    setReplySubject(`Re: ${msg.service} - PPW DevStudio`);
    setReplyMessage('');
    setReplyError(null);
  };

  const handleCancelReply = () => {
    setReplyingToId(null);
    setReplySubject('');
    setReplyMessage('');
    setReplyError(null);
  };

  const handleSendReply = async (e: React.FormEvent, msg: ContactMessage) => {
    e.preventDefault();
    setReplyError(null);

    const trimmedSubject = replySubject.trim();
    const trimmedBody = replyMessage.trim();

    if (!trimmedSubject) {
      setReplyError('Please enter a subject.');
      return;
    }
    if (!trimmedBody) {
      setReplyError('Please enter a reply message.');
      return;
    }
    if (!user) {
      setReplyError('Please sign in again to send a reply.');
      return;
    }

    setIsSendingReply(true);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          to: msg.email,
          subject: trimmedSubject,
          message: trimmedBody,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await response.json() : null;

      if (!response.ok || !data?.success) {
        const errorMessage =
          data?.error ||
          'Could not reach the email reply endpoint. Ensure this site is deployed on Vercel with /api/reply configured.';
        throw new Error(errorMessage);
      }

      // Only mark message as replied in Firestore after email is sent successfully
      await updateMessageStatus(msg.id, 'replied');
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: 'replied', updatedAt: new Date() } : m))
      );
      handleCancelReply();
      showNotice('success', `Reply sent to ${msg.email} and marked as replied.`);
    } catch (err) {
      setReplyError(formatReadableError(err));
    } finally {
      setIsSendingReply(false);
    }
  };

  // ---------- Loading Auth State ----------

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-[#102A56]">
          <Loader2 className="w-7 h-7 animate-spin text-[#0EA5E9]" />
          <p className="text-sm font-medium text-slate-600">Checking admin session...</p>
        </div>
      </div>
    );
  }

  // ---------- Signed Out View ----------

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-8 space-y-6 text-center">
          <div className="flex items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#102A56] to-[#0EA5E9] text-white flex items-center justify-center shadow-md relative">
              <Lock className="w-6 h-6" />
              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#FBBF24] ring-2 ring-white" />
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#0EA5E9]">
              PPW DevStudio
            </span>
            <h1 className="text-2xl font-extrabold text-[#102A56]">Admin Panel</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in with the authorized Google account to manage portfolio projects, services, and contact inquiries.
            </p>
          </div>

          {authError && (
            <div className="flex items-start gap-2 text-left p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-3 pt-1">
            <button
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#102A56] to-[#0EA5E9] hover:from-[#0c2246] hover:to-[#0284c7] text-white font-bold text-sm shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-70"
            >
              {isSigningIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Shield className="w-4 h-4 text-[#FBBF24]" />
              )}
              <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>

            <button
              onClick={() => onNavigate('home')}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Portfolio</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            Restricted access · Verified admin email required
          </p>
        </div>
      </div>
    );
  }

  // ---------- Unauthorized Signed-In User View ----------

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-rose-200 shadow-xl p-8 space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
            <ShieldAlert className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-[#102A56]">Access Denied</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              You are signed in as{' '}
              <strong className="text-[#102A56] break-all">{user.email || 'Unknown account'}</strong>
              {!user.emailVerified && ' (email not verified)'}. Only the authorized portfolio owner (
              <strong className="text-[#102A56] break-all">{ADMIN_EMAIL}</strong>) can access this admin panel.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <button
              onClick={handleSignOut}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#102A56] hover:bg-[#0c2246] text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out & Switch Account</span>
            </button>
            <button
              onClick={() => onNavigate('home')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Portfolio</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Authorized Admin Dashboard ----------

  const previewThumbnailSrc = resolveProjectThumbnail(
    projectForm.thumbnailMode === 'preset'
      ? projectForm.thumbnailPreset
      : projectForm.thumbnailUrl
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#102A56]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[#102A56] to-[#0EA5E9] text-white font-extrabold text-sm shadow-sm">
              PPW
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#FBBF24] ring-2 ring-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold text-[#102A56] leading-none">
                  Admin Studio
                </h1>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Shield className="w-3 h-3" />
                  Verified
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[260px] sm:max-w-none">
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleRefreshAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              title="Refresh data from Firestore"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>

            <button
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#0EA5E9] text-[#102A56] text-xs font-semibold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>View Site</span>
            </button>

            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Feedback Banner */}
        {notice && (
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-xs font-semibold border shadow-xs ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === 'success' ? (
                <Check className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              )}
              <span>{notice.text}</span>
            </div>
            <button
              onClick={() => setNotice(null)}
              className="p-1 rounded-md hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500">Projects in Firestore</span>
              <p className="text-2xl font-extrabold text-[#102A56] mt-0.5">
                {firestoreProjects.length}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-sky-50 text-[#0EA5E9] flex items-center justify-center">
              <FolderKanban className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500">Services in Firestore</span>
              <p className="text-2xl font-extrabold text-[#102A56] mt-0.5">
                {firestoreServices.length}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-[#102A56] flex items-center justify-center">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500">Contact Messages</span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <p className="text-2xl font-extrabold text-[#102A56]">{messages.length}</p>
                {unreadCount > 0 && (
                  <span className="text-[11px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md">
                    {unreadCount} new
                  </span>
                )}
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* One-Click Import Banner when Firestore catalog is empty */}
        {!isLoadingCatalog && (firestoreProjects.length === 0 || firestoreServices.length === 0) && (
          <div className="bg-gradient-to-r from-[#102A56] to-[#0d3b66] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
            <div className="space-y-1">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FBBF24]" />
                <span>Import Default Portfolio Content</span>
              </h2>
              <p className="text-xs text-slate-200 leading-relaxed max-w-2xl">
                Your live portfolio is currently showing built-in fallback items for empty collections. Import your existing 7 projects and 4 services into Firestore with one click so you can edit or delete them directly.
              </p>
            </div>
            <button
              onClick={handleSeedDefaults}
              disabled={isSeeding}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-sky-50 text-[#102A56] font-bold text-xs shadow-sm transition-colors cursor-pointer disabled:opacity-70"
            >
              {isSeeding ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#0EA5E9]" />
              ) : (
                <Database className="w-4 h-4 text-[#0EA5E9]" />
              )}
              <span>{isSeeding ? 'Importing...' : 'Import Default Data'}</span>
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="bg-white rounded-2xl border border-slate-200 p-1.5 flex flex-wrap items-center gap-1.5 shadow-xs">
          <button
            onClick={() => setActiveTab('projects')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'projects'
                ? 'bg-[#102A56] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#102A56]'
            }`}
          >
            <FolderKanban className="w-4 h-4" />
            <span>Projects ({firestoreProjects.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('services')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'services'
                ? 'bg-[#102A56] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#102A56]'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Services ({firestoreServices.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('messages')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'messages'
                ? 'bg-[#102A56] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#102A56]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Messages ({messages.length})</span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FBBF24] text-[#102A56]">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        {/* ==================== PROJECTS TAB ==================== */}
        {activeTab === 'projects' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#102A56]">Manage Projects</h2>
                <p className="text-xs text-slate-500">
                  Changes appear on the public Featured Projects page right away.
                </p>
              </div>
              <button
                onClick={openAddProject}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#102A56] to-[#0EA5E9] hover:from-[#0c2246] hover:to-[#0284c7] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Project</span>
              </button>
            </div>

            {isLoadingCatalog ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-[#0EA5E9]" />
                <span>Loading projects...</span>
              </div>
            ) : firestoreProjects.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                <FolderKanban className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-[#102A56]">No projects in Firestore yet</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Click "Import Default Data" above to copy your existing portfolio projects into Firestore, or add a brand new project.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {firestoreProjects.map((project) => {
                  const imgSrc = resolveProjectThumbnail(project.thumbnail);
                  const isConfirming = confirmDeleteProjectId === project.id;
                  return (
                    <div
                      key={project.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative aspect-video bg-slate-100 overflow-hidden">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={project.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                              No preview image
                            </div>
                          )}
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#102A56]/90 text-white text-[10px] font-bold">
                            #{project.order ?? 0}
                          </span>
                          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-white/95 text-[#0EA5E9] text-[10px] font-bold shadow-xs max-w-[65%] truncate">
                            {project.category}
                          </span>
                        </div>

                        <div className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-bold text-sm text-[#102A56] leading-snug">
                              {project.name}
                            </h3>
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              {project.year}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-2">
                            {project.description}
                          </p>
                          {project.liveDemoUrl && (
                            <a
                              href={project.liveDemoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0EA5E9] hover:underline truncate max-w-full"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{project.liveDemoUrl}</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="p-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        {isConfirming ? (
                          <div className="flex items-center gap-2 w-full">
                            <span className="text-[11px] font-semibold text-rose-700 mr-auto">
                              Delete this project?
                            </span>
                            <button
                              onClick={() => handleConfirmDeleteProject(project.id)}
                              disabled={deletingId === project.id}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {deletingId === project.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteProjectId(null)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => openEditProject(project)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-100 hover:bg-[#102A56] hover:text-white text-[#102A56] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => setConfirmDeleteProjectId(project.id)}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== SERVICES TAB ==================== */}
        {activeTab === 'services' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#102A56]">Manage Services</h2>
                <p className="text-xs text-slate-500">
                  Update the services shown on the Services page and inquiry dropdowns.
                </p>
              </div>
              <button
                onClick={openAddService}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#102A56] to-[#0EA5E9] hover:from-[#0c2246] hover:to-[#0284c7] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Service</span>
              </button>
            </div>

            {isLoadingCatalog ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-[#0EA5E9]" />
                <span>Loading services...</span>
              </div>
            ) : firestoreServices.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                <Briefcase className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-[#102A56]">No services in Firestore yet</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Click "Import Default Data" above to copy your 4 default services, or create a new one.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {firestoreServices.map((service) => {
                  const isConfirming = confirmDeleteServiceId === service.id;
                  return (
                    <div
                      key={service.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-sky-50 text-[#0EA5E9] flex items-center justify-center shrink-0">
                              {renderServiceIcon(service.iconName)}
                            </div>
                            <div>
                              <h3 className="font-bold text-base text-[#102A56]">
                                {service.title}
                              </h3>
                              <span className="text-[11px] font-mono text-slate-400">
                                Order #{service.order ?? 0} · Icon: {service.iconName}
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {service.shortDesc}
                        </p>

                        {service.deliverables.length > 0 && (
                          <div className="pt-2 border-t border-slate-100 space-y-1">
                            {service.deliverables.slice(0, 4).map((item, idx) => (
                              <div
                                key={idx}
                                className="flex items-start gap-2 text-xs text-slate-600"
                              >
                                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                <span>{item}</span>
                              </div>
                            ))}
                            {service.deliverables.length > 4 && (
                              <span className="text-[11px] text-slate-400 pl-5">
                                +{service.deliverables.length - 4} more deliverables
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        {isConfirming ? (
                          <div className="flex items-center gap-2 w-full">
                            <span className="text-[11px] font-semibold text-rose-700 mr-auto">
                              Delete this service?
                            </span>
                            <button
                              onClick={() => handleConfirmDeleteService(service.id)}
                              disabled={deletingId === service.id}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {deletingId === service.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteServiceId(null)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => openEditService(service)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-100 hover:bg-[#102A56] hover:text-white text-[#102A56] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => setConfirmDeleteServiceId(service.id)}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== MESSAGES TAB ==================== */}
        {activeTab === 'messages' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#102A56]">Contact & Hire Me Inbox</h2>
                <p className="text-xs text-slate-500">
                  Private messages readable only by {ADMIN_EMAIL}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                {(['all', 'new', 'read', 'replied'] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setMessageFilter(filter)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      messageFilter === filter
                        ? 'bg-[#0EA5E9] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            {messagesError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{messagesError}</span>
              </div>
            )}

            {isLoadingMessages ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-[#0EA5E9]" />
                <span>Loading messages...</span>
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
                <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-[#102A56]">No messages found</h3>
                <p className="text-xs text-slate-500">
                  {messageFilter === 'all'
                    ? 'Submissions from your Contact page and Hire Me modal will appear here.'
                    : `No messages with status "${messageFilter}".`}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredMessages.map((msg) => {
                  const isConfirming = confirmDeleteMessageId === msg.id;
                  const statusBadge =
                    msg.status === 'new'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : msg.status === 'replied'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';

                  return (
                    <div
                      key={msg.id}
                      className={`bg-white rounded-2xl border p-5 sm:p-6 shadow-xs space-y-4 ${
                        msg.status === 'new' ? 'border-[#0EA5E9]/50' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[#102A56]">{msg.name}</h3>
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${statusBadge}`}
                            >
                              {msg.status}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-sky-50 text-[#0EA5E9] border border-sky-200">
                              {msg.source === 'hire_me' ? 'Hire Me Modal' : 'Contact Form'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                            <a
                              href={`mailto:${msg.email}?subject=${encodeURIComponent(
                                `Re: ${msg.service} - PPW DevStudio`
                              )}`}
                              className="inline-flex items-center gap-1 font-semibold text-[#0EA5E9] hover:underline break-all"
                            >
                              <Mail className="w-3.5 h-3.5 shrink-0" />
                              <span>{msg.email}</span>
                            </a>
                            <button
                              onClick={() => handleCopySenderEmail(msg.id, msg.email)}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#102A56] px-1.5 py-0.5 rounded bg-slate-100 cursor-pointer"
                            >
                              {copiedEmailId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span className="text-emerald-700">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <span className="text-[11px] font-mono text-slate-400 shrink-0">
                          {formatTimestamp(msg.createdAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-100">
                        <span>
                          <strong className="text-[#102A56]">Service:</strong> {msg.service}
                        </span>
                        {msg.timeline && (
                          <span>
                            <strong className="text-[#102A56]">Timeline:</strong> {msg.timeline}
                          </span>
                        )}
                        {msg.budget && (
                          <span>
                            <strong className="text-[#102A56]">Budget:</strong> {msg.budget}
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {msg.message}
                      </p>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {msg.status !== 'new' && (
                            <button
                              onClick={() => handleUpdateMessageStatus(msg.id, 'new')}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold cursor-pointer"
                            >
                              Mark New
                            </button>
                          )}
                          {msg.status !== 'read' && (
                            <button
                              onClick={() => handleUpdateMessageStatus(msg.id, 'read')}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              Mark Read
                            </button>
                          )}
                          {msg.status !== 'replied' && (
                            <button
                              onClick={() => handleUpdateMessageStatus(msg.id, 'replied')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold cursor-pointer"
                            >
                              Mark Replied
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenReply(msg)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              replyingToId === msg.id
                                ? 'bg-[#102A56] text-white'
                                : 'bg-[#0EA5E9] hover:bg-[#0284c7] text-white'
                            }`}
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>{replyingToId === msg.id ? 'Close Reply' : 'Reply'}</span>
                          </button>
                        </div>

                        {isConfirming ? (
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold text-rose-700">Delete?</span>
                            <button
                              onClick={() => handleConfirmDeleteMessage(msg.id)}
                              disabled={deletingId === msg.id}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              {deletingId === msg.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteMessageId(null)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteMessageId(msg.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>

                      {replyingToId === msg.id && (
                        <form
                          onSubmit={(e) => handleSendReply(e, msg)}
                          className="mt-2 p-4 rounded-xl bg-slate-50 border border-sky-200 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#102A56]">
                              Reply to {msg.name} ({msg.email})
                            </span>
                            <button
                              type="button"
                              onClick={handleCancelReply}
                              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                              aria-label="Close reply box"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {replyError && (
                            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                              <span>{replyError}</span>
                            </div>
                          )}

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-slate-600">
                              Subject
                            </label>
                            <input
                              type="text"
                              required
                              maxLength={200}
                              value={replySubject}
                              onChange={(e) => setReplySubject(e.target.value)}
                              disabled={isSendingReply}
                              className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs sm:text-sm text-[#102A56] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9] disabled:opacity-60"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-slate-600">
                              Message
                            </label>
                            <textarea
                              required
                              rows={4}
                              maxLength={5000}
                              placeholder="Write your reply..."
                              value={replyMessage}
                              onChange={(e) => setReplyMessage(e.target.value)}
                              disabled={isSendingReply}
                              className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs sm:text-sm text-[#102A56] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9] resize-y disabled:opacity-60"
                            />
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={handleCancelReply}
                              disabled={isSendingReply}
                              className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isSendingReply}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#102A56] to-[#0EA5E9] hover:from-[#0c2246] hover:to-[#0284c7] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-70"
                            >
                              {isSendingReply ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Sending...</span>
                                </>
                              ) : (
                                <>
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Send</span>
                                </>
                              )}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ==================== PROJECT ADD/EDIT MODAL ==================== */}
      {isProjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#102A56]">
                {editingProjectId ? 'Edit Project' : 'Add New Project'}
              </h3>
              <button
                onClick={() => setIsProjectModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="overflow-y-auto p-6 space-y-4">
              {projectFormError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                  <span>{projectFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Project Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={projectForm.name}
                    onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Category *</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    placeholder="e.g. Restaurant & Hotel Website"
                    value={projectForm.category}
                    onChange={(e) => setProjectForm({ ...projectForm, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Tagline</label>
                <input
                  type="text"
                  maxLength={180}
                  value={projectForm.tagline}
                  onChange={(e) => setProjectForm({ ...projectForm, tagline: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Client *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={projectForm.client}
                    onChange={(e) => setProjectForm({ ...projectForm, client: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Year *</label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={projectForm.year}
                    onChange={(e) => setProjectForm({ ...projectForm, year: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Display Order (0-1000)</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={projectForm.order}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, order: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Live Demo URL</label>
                  <input
                    type="url"
                    maxLength={500}
                    placeholder="https://example.vercel.app/"
                    value={projectForm.liveDemoUrl}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, liveDemoUrl: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Status *</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={projectForm.status}
                    onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div className="space-y-2 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">Thumbnail Image</label>
                  <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setProjectForm({ ...projectForm, thumbnailMode: 'url' })}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        projectForm.thumbnailMode === 'url'
                          ? 'bg-[#102A56] text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      HTTPS URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setProjectForm({ ...projectForm, thumbnailMode: 'preset' })}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        projectForm.thumbnailMode === 'preset'
                          ? 'bg-[#102A56] text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      Built-in Preset
                    </button>
                  </div>
                </div>

                {projectForm.thumbnailMode === 'url' ? (
                  <input
                    type="url"
                    maxLength={1000}
                    placeholder="https://images.example.com/preview.jpg"
                    value={projectForm.thumbnailUrl}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, thumbnailUrl: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                  />
                ) : (
                  <select
                    value={projectForm.thumbnailPreset}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, thumbnailPreset: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                  >
                    {THUMBNAIL_PRESETS.map((preset) => (
                      <option key={preset.key} value={preset.key}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                )}

                {previewThumbnailSrc && (
                  <div className="mt-2 rounded-lg overflow-hidden border border-slate-200 aspect-video max-w-[240px] bg-slate-100">
                    <img
                      src={previewThumbnailSrc}
                      alt="Thumbnail preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Short Description *</label>
                <textarea
                  required
                  rows={2}
                  maxLength={600}
                  value={projectForm.description}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, description: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Full Overview</label>
                <textarea
                  rows={3}
                  maxLength={2500}
                  value={projectForm.longDescription}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, longDescription: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Technologies (comma separated, max 12)
                  </label>
                  <input
                    type="text"
                    value={projectForm.technologiesText}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, technologiesText: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Design Theme</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={projectForm.designTheme}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, designTheme: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Key Highlights (one per line, max 12)
                </label>
                <textarea
                  rows={3}
                  value={projectForm.highlightsText}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, highlightsText: e.target.value })
                  }
                  placeholder={'Responsive mobile-first layout\nFast static deployment'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={projectForm.isLiveUrlPending}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, isLiveUrlPending: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#0EA5E9] focus:ring-[#0EA5E9]"
                />
                <span>Live URL is currently pending deployment</span>
              </label>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProjectModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProject}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#102A56] to-[#0EA5E9] hover:from-[#0c2246] hover:to-[#0284c7] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-70"
                >
                  {isSavingProject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingProjectId ? 'Save Changes' : 'Create Project'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== SERVICE ADD/EDIT MODAL ==================== */}
      {isServiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#102A56]">
                {editingServiceId ? 'Edit Service' : 'Add New Service'}
              </h3>
              <button
                onClick={() => setIsServiceModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveService} className="overflow-y-auto p-6 space-y-4">
              {serviceFormError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                  <span>{serviceFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Service Title *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={serviceForm.title}
                    onChange={(e) => setServiceForm({ ...serviceForm, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Order (0-1000)</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={serviceForm.order}
                    onChange={(e) =>
                      setServiceForm({ ...serviceForm, order: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700">Icon</label>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {SERVICE_ICON_OPTIONS.map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setServiceForm({ ...serviceForm, iconName })}
                      className={`flex flex-col items-center gap-1 p-2 rounded-xl border text-[10px] font-semibold transition-colors cursor-pointer ${
                        serviceForm.iconName === iconName
                          ? 'bg-[#102A56] text-white border-[#102A56]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-[#0EA5E9]'
                      }`}
                    >
                      {renderServiceIcon(iconName, 'w-4 h-4')}
                      <span className="truncate max-w-full">{iconName}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Short Description *</label>
                <textarea
                  required
                  rows={2}
                  maxLength={400}
                  value={serviceForm.shortDesc}
                  onChange={(e) => setServiceForm({ ...serviceForm, shortDesc: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Full Description</label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={serviceForm.fullDesc}
                  onChange={(e) => setServiceForm({ ...serviceForm, fullDesc: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Deliverables (one per line, max 12)
                </label>
                <textarea
                  rows={4}
                  value={serviceForm.deliverablesText}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, deliverablesText: e.target.value })
                  }
                  placeholder={'Single Page Applications\nAPI Integration'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsServiceModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingService}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#102A56] to-[#0EA5E9] hover:from-[#0c2246] hover:to-[#0284c7] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-70"
                >
                  {isSavingService && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingServiceId ? 'Save Changes' : 'Create Service'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
