'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Droplets,
  ExternalLink,
  FileCheck,
  FileDown,
  FileText,
  Filter,
  History,
  Image as ImageIcon,
  Layers,
  MapPin,
  Maximize2,
  Pencil,
  PencilLine,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
  Waves,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatLkr, formatDate } from '@/lib/monitoring/format';
import { STATUS_META, type Project, type ProjectStatus } from '@/lib/monitoring/types';
import type { SessionUser } from '@/lib/auth/types';
import { isAdminRole } from '@/lib/auth/roles';
import {
  type HubProject,
  type BOQComponent,
  type IPCEntry,
  type SiteOrderDirective,
  type ComplianceCheckItem,
  type ProjectInspectionPhoto,
  type HydrologyLog,
} from '@/lib/data/district-hub-store';
import { cn } from '@/lib/utils';

interface ProjectPageClientProps {
  project: Project;
  user: SessionUser;
  basePath: string;
}

type TabKey = 'boq' | 'agreements' | 'financials' | 'weather' | 'photos';

interface TabItem {
  key: TabKey;
  label: string;
  badge?: string;
}

const TABS: TabItem[] = [
  { key: 'boq', label: 'BOQ & Physical Progress', badge: '5' },
  { key: 'agreements', label: 'Agreements & Contract Specs' },
  { key: 'financials', label: 'Financials & IPC Ledger', badge: '3' },
  { key: 'weather', label: 'Time, Weather & Delay (EOT)' },
  { key: 'photos', label: 'Site Photos & Inspections' },
];

export function ProjectPageClient({ project: initialProject, user, basePath }: ProjectPageClientProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('boq');
  const [hubProject, setHubProject] = useState<HubProject | null>(null);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [weeklyUpdateOpen, setWeeklyUpdateOpen] = useState(false);
  const [boqModalOpen, setBoqModalOpen] = useState(false);
  const [ipcModalOpen, setIpcModalOpen] = useState(false);
  const [siteOrderModalOpen, setSiteOrderModalOpen] = useState(false);
  const [hydrologyModalOpen, setHydrologyModalOpen] = useState(false);
  const [photoUploadOpen, setPhotoUploadOpen] = useState(false);
  const [irrFormOpen, setIrrFormOpen] = useState(false);
  const [auditLogOpen, setAuditLogOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [editingSiteOrder, setEditingSiteOrder] = useState<SiteOrderDirective | null>(null);
  const [editingIpc, setEditingIpc] = useState<IPCEntry | null>(null);
  const [editingBoqItem, setEditingBoqItem] = useState<BOQComponent | null>(null);
  const [boqItemModalOpen, setBoqItemModalOpen] = useState(false);
  const [financialSpecsModalOpen, setFinancialSpecsModalOpen] = useState(false);
  const [projectDetailsModalOpen, setProjectDetailsModalOpen] = useState(false);

  // Forms state
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const canManage = isAdminRole(user.role) || user.role === 'technical_officer';
  const isTO = user.role === 'technical_officer';
  const canDataEntry = isTO || canManage;

  // Load live HubProject with rich dossier
  const loadProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/hub-projects?id=${initialProject.id}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.project) {
          setHubProject(data.project);
        }
      }
    } catch (e) {
      console.error('Error loading hub project:', e);
    } finally {
      setLoading(false);
    }
  }, [initialProject.id]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  const p = hubProject || (initialProject as unknown as HubProject);

  // Dynamic calculations
  const boqComponents: BOQComponent[] = useMemo(() => {
    return p.boqComponents || [];
  }, [p.boqComponents]);

  // Formula: P = sum(Wi * Ci) / 100
  const weightedPhysicalCalculated = useMemo(() => {
    if (!boqComponents.length) return p.physicalProgress || 0;
    const sum = boqComponents.reduce((acc, b) => acc + ((b.weight || 0) * (b.actualProgress || 0)) / 100, 0);
    return Math.round(sum * 10) / 10;
  }, [boqComponents, p.physicalProgress]);

  const targetProgress = p.targetProgress ?? p.targetPhysicalProgress ?? 68.5;
  const variance = Math.round((weightedPhysicalCalculated - targetProgress) * 10) / 10;

  const ipcs: IPCEntry[] = useMemo(() => p.ipcs || [], [p.ipcs]);
  const paidIPCAmount = useMemo(() => {
    return ipcs
      .filter((i) => i.status === 'PAID')
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
  }, [ipcs]);

  const underReviewIPCAmount = useMemo(() => {
    return ipcs
      .filter((i) => i.status === 'UNDER DE REVIEW' || i.status === 'PENDING')
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
  }, [ipcs]);

  const totalContractBudget = p.budgetAllocated || 142500000;
  const advancePaid = p.advancePaidAmount ?? 28500000;
  const advanceRecovered = Math.round((advancePaid * (p.advanceRecoveredPercent ?? 40)) / 100);
  const totalDisbursed = paidIPCAmount + (advancePaid - advanceRecovered);
  const financialPct = totalContractBudget > 0 ? Math.round((totalDisbursed / totalContractBudget) * 1000) / 10 : 0;
  const uncommittedBalance = Math.max(0, totalContractBudget - totalDisbursed - underReviewIPCAmount);
  const retentionHeld = p.retentionHeldAmount ?? Math.round(paidIPCAmount * 0.05);

  const { totalDays, daysElapsed, timeElapsedPct } = useMemo(() => {
    if (p.startDate && p.endDate) {
      const start = new Date(p.startDate).getTime();
      const end = new Date(p.endDate).getTime();
      const now = Date.now();
      const total = Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
      const elapsed = Math.max(0, Math.min(total, Math.round((now - start) / (1000 * 60 * 60 * 24))));
      const pct = Math.round((elapsed / total) * 1000) / 10;
      return { totalDays: total, daysElapsed: elapsed, timeElapsedPct: pct };
    }
    const total = p.totalContractDays || 320;
    const elapsed = p.daysElapsed || 148;
    return {
      totalDays: total,
      daysElapsed: elapsed,
      timeElapsedPct: Math.round((elapsed / total) * 1000) / 10,
    };
  }, [p.startDate, p.endDate, p.totalContractDays, p.daysElapsed]);

  // Toggle compliance item
  async function handleToggleCompliance(itemId: string) {
    try {
      const res = await fetch(`/api/hub-projects/${p.id}/compliance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ complianceId: itemId }),
      });
      if (res.ok) {
        const data = await res.json();
        setHubProject(data.project);
        toast.success('Compliance status updated');
      }
    } catch {
      toast.error('Failed to update compliance');
    }
  }

  // Handle Photo Upload
  async function handlePhotoUpload(file: File) {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (JPG, PNG, WebP)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Photo size must be less than 10MB');
      return;
    }

    setUploading(true);
    setUploadProgress(20);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', `Site Inspection - ${p.code}`);
    formData.append('chainage', 'Ch. 1+500');

    const timer = setInterval(() => {
      setUploadProgress((prev) => (prev >= 85 ? prev : prev + 25));
    }, 150);

    try {
      const res = await fetch(`/api/hub-projects/${p.id}/photos`, {
        method: 'POST',
        body: formData,
      });
      clearInterval(timer);
      setUploadProgress(100);

      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      setHubProject(data.project);
      toast.success('Inspection photo uploaded & signed!');
      setPhotoUploadOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      toast.error(msg);
    } finally {
      setTimeout(() => {
        setUploading(false);
        setUploadProgress(0);
      }, 500);
    }
  }

  async function handleDeleteSiteOrder(orderId: string) {
    if (!confirm('Are you sure you want to delete this directive?')) return;
    try {
      const res = await fetch(`/api/hub-projects/${p.id}/site-orders?orderId=${orderId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete directive');
      const data = await res.json();
      setHubProject(data.project);
      toast.success('Directive deleted');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error deleting directive';
      toast.error(msg);
    }
  }

  async function handleDeleteIpc(ipcId: string) {
    if (!confirm('Are you sure you want to delete this IPC claim?')) return;
    try {
      const res = await fetch(`/api/hub-projects/${p.id}/ipc?ipcId=${ipcId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete IPC');
      const data = await res.json();
      setHubProject(data.project);
      toast.success('IPC certificate deleted & financials recalculated');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error deleting IPC';
      toast.error(msg);
    }
  }

  async function handleDeleteBOQComponent(itemId: string) {
    if (boqComponents.length <= 1) {
      toast.error('Project must retain at least one BOQ component');
      return;
    }
    const itemToDelete = boqComponents.find((b) => b.id === itemId);
    if (!confirm(`Are you sure you want to delete "${itemToDelete?.name || 'this BOQ component'}"?`)) return;

    const remaining = boqComponents.filter((b) => b.id !== itemId);
    try {
      const res = await fetch(`/api/hub-projects/${p.id}/boq`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ boqComponents: remaining }),
      });
      if (!res.ok) throw new Error('Failed to delete BOQ component');
      const data = await res.json();
      setHubProject(data.project);
      toast.success('BOQ component deleted & physical progress recalculated');
    } catch {
      toast.error('Failed to delete BOQ component');
    }
  }

  return (
    <div className="space-y-6">
      {/* ---------------- Top Header: Breadcrumb & Actions ---------------- */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-portal-muted">
          <Link href={`${basePath}/dashboard`} className="hover:text-primary-600">
            Provincial Overview
          </Link>
          <span>/</span>
          <Link
            href={`${basePath}/overview/districts/${p.districtSlug || 'galle'}`}
            className="hover:text-primary-600"
          >
            {p.districtName || 'Galle'} District ({p.districtSlug === 'matara' ? 'DEO-MTR-02' : p.districtSlug === 'hambantota' ? 'DEO-HBT-03' : 'DEO-GAL-01'})
          </Link>
          <span>/</span>
          <Link
            href={`${basePath}/overview/districts/${p.districtSlug || 'galle'}`}
            className="hover:text-primary-600"
          >
            Project Register
          </Link>
          <span>/</span>
          <span className="font-mono font-bold text-portal-ink">{p.code}</span>
        </nav>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-portal-line bg-white px-3 text-[11px] font-bold text-portal-ink shadow-sm transition-colors hover:bg-portal-input dark:bg-portal-surface"
            title="Export official project dossier report"
          >
            <FileDown className="h-3.5 w-3.5 text-primary-600" />
            <span>Export Dossier (PDF)</span>
          </button>

          <button
            type="button"
            onClick={() => setIrrFormOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-portal-line bg-white px-3 text-[11px] font-bold text-portal-ink shadow-sm transition-colors hover:bg-portal-input dark:bg-portal-surface"
            title="Form IRR/PF-01 Official Progress Measurement"
          >
            <FileText className="h-3.5 w-3.5 text-slate-600" />
            <span>Form IRR/PF-01</span>
          </button>

          <button
            type="button"
            onClick={() => setAuditLogOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-portal-line bg-white px-3 text-[11px] font-bold text-portal-ink shadow-sm transition-colors hover:bg-portal-input dark:bg-portal-surface"
            title="View inspection & audit custody log"
          >
            <History className="h-3.5 w-3.5 text-slate-600" />
            <span>Audit Log</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setProjectDetailsModalOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary-500 bg-primary-50 px-3 text-[11px] font-bold text-primary-700 shadow-sm transition-colors hover:bg-primary-100 dark:border-primary-700 dark:bg-primary-950 dark:text-primary-300"
              title="Edit Project Specs, Budget, Dates & Contractors"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Project Specs & Data</span>
            </button>
          )}

          {canDataEntry && (
            <button
              type="button"
              onClick={() => setWeeklyUpdateOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-[11px] font-bold text-white shadow transition-colors hover:bg-black dark:bg-primary-600 dark:hover:bg-primary-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Weekly Progress Update</span>
            </button>
          )}
        </div>
      </div>

      {/* ---------------- Engineering Hero Card ---------------- */}
      <section className="card-modern relative overflow-hidden border-portal-line bg-white p-6 shadow-sm dark:bg-portal-surface">
        {/* Top Badges Row */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-slate-900 px-2.5 py-1 font-mono text-[10.5px] font-extrabold tracking-wider text-white">
            {p.code}
          </span>

          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-[10.5px] font-bold',
              p.status === 'delayed'
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
            )}
          >
            • {p.status === 'delayed' ? 'DELAYED' : 'ONGOING - ON TRACK'}
          </span>

          <span className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300">
            {p.waterCriticality || 'HIGH WATER CRITICALITY'}
          </span>

          <span className="text-[11px] font-semibold text-portal-subtext">
            {p.projectType || 'Irrigation Rehabilitation'}
          </span>
        </div>

        {/* Titles & Trilingual Notation */}
        <div className="mt-3">
          <h1 className="font-heading text-xl font-extrabold text-portal-ink sm:text-2xl">
            {p.name}
          </h1>
          <p className="mt-1 text-[11.5px] font-semibold text-portal-subtext">
            {p.sinhalaTitle} | {p.tamilTitle}
          </p>
        </div>

        {/* 3 Top Highlight KPI Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* 1: Physical Progress */}
          <div className="rounded-xl border border-portal-line bg-portal-canvas/70 p-4">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-portal-muted">
              Physical Progress
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-heading text-2xl font-black text-portal-ink">
                {weightedPhysicalCalculated}%
              </span>
              <span
                className={cn(
                  'text-xs font-bold',
                  variance >= 0 ? 'text-emerald-600' : 'text-rose-600'
                )}
              >
                (Var {variance >= 0 ? `+${variance}%` : `${variance}%`})
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px] font-semibold text-portal-subtext">
              Target: {targetProgress}%
            </p>
            <ProgressBar
              value={weightedPhysicalCalculated}
              className="mt-2"
              label="Physical Progress"
            />
          </div>

          {/* 2: Financial Disbursed */}
          <div className="rounded-xl border border-portal-line bg-portal-canvas/70 p-4">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-portal-muted">
              Financial Disbursed
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-heading text-2xl font-black text-portal-ink">
                {financialPct}%
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px] font-semibold text-portal-subtext">
              Rs. {(totalDisbursed / 1e6).toFixed(2)} / {(totalContractBudget / 1e6).toFixed(1)} M
            </p>
            <ProgressBar
              value={financialPct}
              className="mt-2"
              label="Financial Progress"
            />
          </div>

          {/* 3: Contract Time */}
          <div className="rounded-xl border border-portal-line bg-portal-canvas/70 p-4">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-portal-muted">
              Contract Time
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-heading text-2xl font-black text-portal-ink">
                {timeElapsedPct}%
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px] font-semibold text-portal-subtext">
              {daysElapsed} / {totalDays} Days
            </p>
            <ProgressBar
              value={timeElapsedPct}
              className="mt-2"
              label="Contract Time"
            />
          </div>
        </div>

        {/* 4 Metadata Info Boxes */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div
            onClick={() => canManage && setProjectDetailsModalOpen(true)}
            className="group relative cursor-pointer rounded-lg border border-portal-line/80 bg-white p-3 transition-colors hover:border-primary-400 hover:bg-primary-50/20 dark:bg-portal-surface"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-portal-muted">
                <MapPin className="h-3 w-3 text-primary-600" />
                <span>District & Basin</span>
              </div>
              {canManage && (
                <Pencil className="h-3 w-3 text-portal-muted opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </div>
            <p className="mt-1 text-xs font-bold text-portal-ink">
              {p.districtName} / {p.subDivision || 'Baddegama Sub-Div'}
            </p>
            <p className="text-[10.5px] text-portal-subtext">{p.riverBasin}</p>
          </div>

          <div
            onClick={() => canManage && setProjectDetailsModalOpen(true)}
            className="group relative cursor-pointer rounded-lg border border-portal-line/80 bg-white p-3 transition-colors hover:border-primary-400 hover:bg-primary-50/20 dark:bg-portal-surface"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-portal-muted">
                <Layers className="h-3 w-3 text-primary-600" />
                <span>Civil Contractor</span>
              </div>
              {canManage && (
                <Pencil className="h-3 w-3 text-portal-muted opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </div>
            <p className="mt-1 text-xs font-bold text-portal-ink">{p.contractor}</p>
            <p className="font-mono text-[10px] text-portal-subtext">{p.contractorRegNo}</p>
          </div>

          <div
            onClick={() => canManage && setProjectDetailsModalOpen(true)}
            className="group relative cursor-pointer rounded-lg border border-portal-line/80 bg-white p-3 transition-colors hover:border-primary-400 hover:bg-primary-50/20 dark:bg-portal-surface"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-portal-muted">
                <Users className="h-3 w-3 text-primary-600" />
                <span>Personnel Assigned</span>
              </div>
              {canManage && (
                <Pencil className="h-3 w-3 text-portal-muted opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </div>
            <p className="mt-1 text-xs font-bold text-portal-ink">{p.engineer}</p>
            <p className="text-[10px] text-portal-subtext">{p.assignedTO}</p>
          </div>

          <div
            onClick={() => canManage && setProjectDetailsModalOpen(true)}
            className="group relative cursor-pointer rounded-lg border border-portal-line/80 bg-white p-3 transition-colors hover:border-primary-400 hover:bg-primary-50/20 dark:bg-portal-surface"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-portal-muted">
                <Calendar className="h-3 w-3 text-primary-600" />
                <span>Schedule Window</span>
              </div>
              {canManage && (
                <Pencil className="h-3 w-3 text-portal-muted opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </div>
            <p className="mt-1 text-xs font-bold text-portal-ink">
              {p.scheduleWindow || `${formatDate(p.startDate)} - ${formatDate(p.endDate)}`}
            </p>
            <p className="text-[10px] text-emerald-600 font-semibold">{p.scheduleRevision || 'Rev 0 | Nil Cost Overrun'}</p>
          </div>
        </div>
      </section>

      {/* ---------------- Navigation Tabs ---------------- */}
      <div className="border-b border-portal-line">
        <div className="flex flex-wrap gap-1 sm:gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={cn(
                'flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-bold transition-colors',
                activeTab === t.key
                  ? 'border-primary-600 text-primary-600 dark:border-primary-400 dark:text-primary-400'
                  : 'border-transparent text-portal-muted hover:text-portal-ink'
              )}
            >
              <span>{t.label}</span>
              {t.badge && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.2 text-[9.5px] font-mono font-bold',
                    activeTab === t.key
                      ? 'bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300'
                      : 'bg-portal-input text-portal-muted'
                  )}
                >
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: BOQ & PHYSICAL PROGRESS (Matches Images 2 & 3 Exactly)              */}
      {/* ========================================================================= */}
      {activeTab === 'boq' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* ---------------- LEFT COLUMN (8 cols): BOQ + IPC + Orders ---------------- */}
          <div className="space-y-6 lg:col-span-8">
            {/* 1. BOQ Component Weighted Physical Progress Card */}
            <div className="card-modern overflow-hidden border border-portal-line bg-white shadow-sm dark:bg-portal-surface">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-portal-line p-4 bg-portal-canvas/40">
                <div>
                  <div className="flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-primary-600" />
                    <h2 className="font-heading text-sm font-bold text-portal-ink">
                      BOQ Component Weighted Physical Progress
                    </h2>
                  </div>
                  <p className="mt-0.5 text-[10.5px] font-mono text-portal-subtext">
                    Formula: P = Σ (Wi × Ci) | Specification SPIP-CIV-VOL-II
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    AS-OF: WEEK 10 (MAR 2026)
                  </span>
                  {canDataEntry && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBoqItem(null);
                          setBoqItemModalOpen(true);
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[10.5px] font-bold text-white shadow-sm hover:bg-emerald-700"
                        title="Add a new BOQ component to this scheme"
                      >
                        <Plus className="h-3 w-3" /> Add Component
                      </button>
                      <button
                        type="button"
                        onClick={() => setBoqModalOpen(true)}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-primary-600 px-2.5 text-[10.5px] font-bold text-white shadow-sm hover:bg-primary-700"
                        title="Batch update weights & actuals"
                      >
                        <Sliders className="h-3 w-3" /> Batch Update
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* BOQ Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-portal-line bg-portal-canvas text-[10px] font-bold uppercase tracking-wider text-portal-muted">
                    <tr>
                      <th className="px-4 py-2.5">BOQ Work Component</th>
                      <th className="px-3 py-2.5 text-center">Weight (Wi)</th>
                      <th className="px-3 py-2.5 text-center">Target</th>
                      <th className="px-3 py-2.5 text-center">Actual (Ci)</th>
                      <th className="px-3 py-2.5">Weighted Actual</th>
                      <th className="px-4 py-2.5">Inspection & Quality Notes</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-portal-line/70">
                    {boqComponents.map((b) => (
                      <tr key={b.id} className="transition-colors hover:bg-portal-canvas/40">
                        <td className="px-4 py-3">
                          <p className="font-bold text-portal-ink leading-snug">{b.name}</p>
                          <p className="font-mono text-[9.5px] text-portal-muted">{b.itemCode}</p>
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold text-portal-ink">
                          {b.weight.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3 text-center font-mono text-portal-muted">
                          {b.targetProgress.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-extrabold text-portal-ink">
                          {b.actualProgress.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                              <div
                                className={cn(
                                  'h-full transition-all',
                                  b.statusTag.includes('DELAYED')
                                    ? 'bg-rose-500'
                                    : b.actualProgress >= b.targetProgress
                                    ? 'bg-emerald-500'
                                    : 'bg-primary-500'
                                )}
                                style={{
                                  width: `${Math.min(100, (b.actualProgress / (b.targetProgress || 100)) * 100)}%`,
                                }}
                              />
                            </div>
                            <span className="font-mono text-[10.5px] font-bold text-portal-ink">
                              {b.weightedActual ? b.weightedActual.toFixed(2) : ((b.weight * b.actualProgress) / 100).toFixed(2)}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase',
                              b.statusTag === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : b.statusTag === 'CURING IN PROGRESS'
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                                : b.statusTag.includes('DELAYED')
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                : b.statusTag.includes('AHEAD')
                                ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                                : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                            )}
                          >
                            {b.statusTag}
                          </span>
                          <p className="mt-0.5 text-[10px] text-portal-subtext">{b.notes}</p>
                        </td>
                        <td className="px-3 py-3 text-right">
                          {canDataEntry && (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBoqItem(b);
                                  setBoqItemModalOpen(true);
                                }}
                                className="rounded p-1.5 text-portal-muted hover:bg-portal-input hover:text-portal-ink transition-colors"
                                title="Edit BOQ Component"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteBOQComponent(b.id)}
                                className="rounded p-1.5 text-portal-muted hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950 transition-colors"
                                title="Delete BOQ Component"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {/* Cumulative Total Footer */}
                  <tfoot className="border-t-2 border-portal-line bg-portal-canvas font-bold text-xs">
                    <tr>
                      <td className="px-4 py-3">
                        <span className="font-heading font-extrabold text-portal-ink">
                          Cumulative Cumulative Weight Σ
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-black text-portal-ink">
                        {boqComponents.reduce((s, b) => s + b.weight, 0).toFixed(1)}%
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-bold text-portal-muted">
                        {targetProgress.toFixed(1)}%
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-black text-portal-ink">
                        —
                      </td>
                      <td colSpan={3} className="px-3 py-3">
                        <span className="font-heading text-sm font-black text-portal-ink">
                          {weightedPhysicalCalculated}%
                        </span>{' '}
                        <span
                          className={cn(
                            'text-[11px]',
                            variance < 0 ? 'text-rose-600' : 'text-emerald-600'
                          )}
                        >
                          (Lag: {Math.abs(variance)}% vs Master Plan)
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* 2. Financial Ledger & IPC Certification Log Card */}
            <div className="card-modern overflow-hidden border border-portal-line bg-white shadow-sm dark:bg-portal-surface">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-portal-line p-4 bg-portal-canvas/40">
                <div>
                  <div className="flex items-center gap-2">
                    <FileCheck className="h-4 w-4 text-emerald-600" />
                    <h2 className="font-heading text-sm font-bold text-portal-ink">
                      Financial Ledger & IPC Certification Log
                    </h2>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-portal-subtext">
                    Contract Sum: {formatLkr(totalContractBudget)} | Advance Limit: {p.advanceLimitPercent ?? 20.0}% | Retention Held ({p.retentionPercent ?? 5.0}%): {formatLkr(retentionHeld)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {canDataEntry && (
                    <button
                      type="button"
                      onClick={() => setFinancialSpecsModalOpen(true)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-portal-line bg-white px-2.5 text-[10.5px] font-bold text-portal-ink shadow-sm hover:bg-portal-input dark:bg-portal-surface"
                      title="Edit Contract Sum, Advance Payment, and Retention parameters"
                    >
                      <Pencil className="h-3 w-3 text-portal-muted" /> Edit Specs
                    </button>
                  )}
                  {canDataEntry && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingIpc(null);
                        setIpcModalOpen(true);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[10.5px] font-bold text-white shadow-sm hover:bg-emerald-700"
                    >
                      <Plus className="h-3 w-3" /> Record IPC Claim
                    </button>
                  )}
                </div>
              </div>

              {/* IPC Cards Grid */}
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                {ipcs.map((ipc) => (
                  <div
                    key={ipc.id}
                    className="rounded-xl border border-portal-line bg-portal-canvas/50 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-portal-ink">{ipc.ipcNumber}</span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase',
                            ipc.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                          )}
                        >
                          {ipc.status}
                        </span>
                        {canManage && (
                          <div className="flex items-center gap-0.5 border-l border-portal-line pl-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIpc(ipc);
                                setIpcModalOpen(true);
                              }}
                              className="rounded p-1 text-portal-muted hover:text-portal-ink"
                              title="Edit IPC"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteIpc(ipc.id)}
                              className="rounded p-1 text-portal-muted hover:text-rose-600"
                              title="Delete IPC"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="mt-1 text-[10px] text-portal-muted">
                      Certified: {ipc.certifiedDate}
                    </p>

                    <p className="mt-2 font-heading text-base font-extrabold text-portal-ink">
                      {formatLkr(ipc.amount)}
                    </p>

                    <div className="mt-2 flex items-center justify-between border-t border-portal-line/60 pt-2 text-[10px]">
                      {ipc.paidDate ? (
                        <p className="text-portal-subtext">
                          Paid on: {ipc.paidDate} <span className="font-mono font-bold text-portal-ink">{ipc.voucherNumber}</span>
                        </p>
                      ) : (
                        <p className="text-amber-700 dark:text-amber-300 font-medium">
                          Verified: {ipc.verifiedBy || 'TO Awaiting Director Sign'}
                        </p>
                      )}
                      {ipc.voucherImageUrl ? (
                        <button
                          type="button"
                          onClick={() => setLightboxPhoto(ipc.voucherImageUrl!)}
                          className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300"
                          title="View Voucher Slip"
                        >
                          <ImageIcon className="h-3 w-3" /> Slip
                        </button>
                      ) : canManage ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIpc(ipc);
                            setIpcModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-portal-muted hover:text-portal-ink"
                          title="Upload Voucher Slip Photo"
                        >
                          <UploadCloud className="h-3 w-3" /> +Slip
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>

              {/* Cumulative Progress Bar */}
              <div className="border-t border-portal-line p-4 bg-white dark:bg-portal-surface">
                <div className="flex items-center justify-between text-xs font-bold text-portal-ink">
                  <span>Cumulative Disbursement vs Estimated Budget</span>
                  <span className="font-mono text-emerald-600">
                    {formatLkr(totalDisbursed)} ({financialPct}%)
                  </span>
                </div>

                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700 flex">
                  {/* Advance segment */}
                  <div
                    className="h-full bg-teal-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, ((advancePaid - advanceRecovered) / totalContractBudget) * 100)}%` }}
                    title={`Advance: ${formatLkr(advancePaid - advanceRecovered)}`}
                  />
                  {/* Paid segment */}
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${Math.min(100, (paidIPCAmount / totalContractBudget) * 100)}%` }}
                    title={`Paid: ${formatLkr(paidIPCAmount)}`}
                  />
                  {/* Under review segment */}
                  <div
                    className="h-full bg-indigo-400 transition-all duration-300"
                    style={{ width: `${Math.min(100, (underReviewIPCAmount / totalContractBudget) * 100)}%` }}
                    title={`Under Review: ${formatLkr(underReviewIPCAmount)}`}
                  />
                </div>

                {/* Legend */}
                <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] font-semibold text-portal-subtext">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-teal-500" />
                    Advance Paid ({formatLkr(advancePaid)}, {p.advanceRecoveredPercent ?? 40}% Recovered)
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                    Certified & Disbursed ({formatLkr(paidIPCAmount)})
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-indigo-400" />
                    Claim Under Review ({formatLkr(underReviewIPCAmount)})
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                    Uncommitted Balance ({formatLkr(uncommittedBalance)})
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Departmental Directives & Site Orders Card */}
            <div className="card-modern overflow-hidden border border-portal-line bg-white shadow-sm dark:bg-portal-surface">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-portal-line p-4 bg-portal-canvas/40">
                <div>
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary-600" />
                    <h2 className="font-heading text-sm font-bold text-portal-ink">
                      Departmental Directives & Site Orders
                    </h2>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-portal-subtext">
                    Official Registry | Legal Custody Chain
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-primary-600">
                    View All ({(p.siteOrders || []).length} Orders) →
                  </span>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setSiteOrderModalOpen(true)}
                      className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-[10.5px] font-bold text-white shadow-sm hover:bg-black dark:bg-primary-600"
                    >
                      <Plus className="h-3 w-3" /> New Directive
                    </button>
                  )}
                </div>
              </div>

              <div className="divide-y divide-portal-line/70">
                {(p.siteOrders || []).map((order) => (
                  <div key={order.id} className="p-4 transition-colors hover:bg-portal-canvas/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-portal-ink">
                          {order.referenceNo}
                        </span>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase',
                            order.badge === 'ISSUED TO CONTRACTOR'
                              ? 'bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-300'
                              : order.badge === 'RECEIVED CONTRACTOR'
                              ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          )}
                        >
                          {order.badge}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-portal-muted">{order.date}</span>
                        {canManage && (
                          <div className="flex items-center gap-1 border-l border-portal-line pl-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSiteOrder(order);
                                setSiteOrderModalOpen(true);
                              }}
                              className="rounded p-1 text-portal-muted hover:bg-portal-input hover:text-portal-ink"
                              title="Edit Directive"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteSiteOrder(order.id)}
                              className="rounded p-1 text-portal-muted hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                              title="Delete Directive"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="mt-1.5 text-xs font-bold text-portal-ink">{order.title}</p>
                    <p className="mt-0.5 text-[11px] text-portal-subtext">{order.signatory}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ---------------- RIGHT COLUMN (4 cols): Hydrology + Compliance + Photos ---------------- */}
          <div className="space-y-6 lg:col-span-4">
            {/* 1. Hydrology & Rain Log Card */}
            <div className="card-modern overflow-hidden border border-portal-line bg-white shadow-sm dark:bg-portal-surface">
              <div className="flex items-center justify-between border-b border-portal-line p-4 bg-portal-canvas/40">
                <div className="flex items-center gap-2">
                  <Waves className="h-4 w-4 text-sky-600" />
                  <h3 className="font-heading text-sm font-bold text-portal-ink">
                    Hydrology & Rain Log
                  </h3>
                </div>
                <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[9px] font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  LIVE
                </span>
              </div>

              <div className="p-4 space-y-4">
                <p className="text-[11px] font-semibold text-portal-subtext">
                  {p.hydrology?.stationName || 'Baddegama Telemetry Stn #09'}
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-portal-line bg-portal-canvas/60 p-3">
                    <p className="text-[9px] font-extrabold uppercase tracking-wider text-portal-muted">
                      Gin Ganga Level
                    </p>
                    <p className="mt-0.5 font-heading text-xl font-black text-portal-ink">
                      {p.hydrology?.riverLevelMeters || 2.68} m
                    </p>
                    <p className="text-[10px] font-semibold text-emerald-600">
                      Safe Margin: +{p.hydrology?.safeMarginMeters || 0.82}m
                    </p>
                  </div>

                  <div className="rounded-lg border border-portal-line bg-portal-canvas/60 p-3">
                    <p className="text-[9px] font-extrabold uppercase tracking-wider text-portal-muted">
                      Rain Stoppage
                    </p>
                    <p className="mt-0.5 font-heading text-xl font-black text-rose-600">
                      {p.hydrology?.rainStoppageDays || 6} Days
                    </p>
                    <p className="text-[10px] text-portal-subtext">
                      Total: {p.hydrology?.totalPrecipitationMm || 210}mm precip.
                    </p>
                  </div>
                </div>

                {/* EOT Claim Status */}
                <div className="rounded-xl border border-portal-line bg-portal-canvas p-3">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-portal-ink">EOT Claim Status</span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-300">
                      {p.hydrology?.eotClaimStatus || 'NO ACTIVE CLAIM'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] text-portal-subtext leading-relaxed">
                    {p.hydrology?.eotNote ||
                      'Contractor currently deploying additional 4-hour catch-up night shift for radial gate assembly to avoid triggering Extension of Time penalty clauses.'}
                  </p>
                  <p className="mt-2 text-[9.5px] font-semibold text-portal-muted">
                    Allowable adverse weather clause: {p.hydrology?.clauseReference || 'Sec 44.1'} | Log verified by DE
                  </p>
                </div>

                {canDataEntry && (
                  <button
                    type="button"
                    onClick={() => setHydrologyModalOpen(true)}
                    className="w-full rounded-lg border border-portal-line py-1.5 text-[11px] font-bold text-portal-ink hover:bg-portal-input"
                  >
                    Log Rainfall & River Gauge
                  </button>
                )}
              </div>
            </div>

            {/* 2. Compliance Checklist Card */}
            <div className="card-modern overflow-hidden border border-portal-line bg-white shadow-sm dark:bg-portal-surface">
              <div className="flex items-center justify-between border-b border-portal-line p-4 bg-portal-canvas/40">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <h3 className="font-heading text-sm font-bold text-portal-ink">
                    Compliance Checklist
                  </h3>
                </div>
                <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  {(p.complianceChecklist || []).filter((c) => c.status === 'active').length} /{' '}
                  {(p.complianceChecklist || []).length || 8} Active
                </span>
              </div>

              <div className="divide-y divide-portal-line/60">
                {(p.complianceChecklist || []).map((c) => (
                  <div
                    key={c.id}
                    onClick={() => canDataEntry && void handleToggleCompliance(c.id)}
                    className={cn(
                      'flex items-center justify-between p-3 transition-colors',
                      canDataEntry ? 'cursor-pointer hover:bg-portal-canvas/50' : ''
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className={cn(
                          'h-4 w-4',
                          c.status === 'active' ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-600'
                        )}
                      />
                      <span className="text-xs font-semibold text-portal-ink">{c.title}</span>
                    </div>
                    <span className="font-mono text-[10px] text-portal-muted">{c.referenceNo}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Interim Inspection Media Card */}
            <div className="card-modern overflow-hidden border border-portal-line bg-white shadow-sm dark:bg-portal-surface">
              <div className="flex items-center justify-between border-b border-portal-line p-4 bg-portal-canvas/40">
                <div>
                  <h3 className="font-heading text-sm font-bold text-portal-ink">
                    Interim Inspection Media
                  </h3>
                  <p className="text-[10px] text-portal-subtext">Site Logged by Eng. TO Perera</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10.5px] font-bold text-primary-600">
                    View All ({(p.inspectionPhotos || []).length})
                  </span>
                  {canDataEntry && (
                    <button
                      type="button"
                      onClick={() => setPhotoUploadOpen(true)}
                      className="inline-flex h-7 items-center gap-1 rounded bg-primary-600 px-2 text-[10px] font-bold text-white shadow-sm hover:bg-primary-700"
                    >
                      <Camera className="h-3 w-3" /> Upload
                    </button>
                  )}
                </div>
              </div>

              {/* Photos Grid */}
              <div className="grid grid-cols-2 gap-2 p-3">
                {(p.inspectionPhotos || []).map((photo) => (
                  <div
                    key={photo.id}
                    onClick={() => setLightboxPhoto(photo.url)}
                    className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-lg border border-portal-line bg-slate-900"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.url}
                      alt={photo.title}
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />
                    <div className="absolute bottom-1.5 left-1.5 right-1.5">
                      <p className="truncate text-[10.5px] font-bold text-white drop-shadow">
                        {photo.title}
                      </p>
                      {photo.chainage && (
                        <p className="font-mono text-[9px] text-white/80">{photo.chainage}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* TO Stamp Footer */}
              <div className="border-t border-portal-line p-3 text-[10px] text-portal-muted flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>
                  Signed: J.K. Perera (ENG-TO- 10-Mar-2026)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* OTHER TABS: Agreements, Financials Ledger, Weather, Photos Gallery        */}
      {/* ========================================================================= */}
      {activeTab === 'agreements' && (
        <div className="card-modern p-6 border border-portal-line bg-white shadow-sm dark:bg-portal-surface space-y-4">
          <h2 className="font-heading text-lg font-bold text-portal-ink">
            Contract Agreement Specifications & Documents
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-portal-line bg-portal-canvas/40 space-y-2">
              <h3 className="font-bold text-portal-ink">Standard Specifications Applied</h3>
              <p className="text-portal-subtext">SPIP-CIV-VOL-II: Standard Specification for Construction of Irrigation Works and Coastal Flood Bunds (Southern Province Engineering Directorate).</p>
              <p className="font-mono text-primary-600 font-bold">Clause 12.4: Ready-Mix Grade 35 Slump Tolerance: 120 ± 25mm</p>
            </div>
            <div className="p-4 rounded-xl border border-portal-line bg-portal-canvas/40 space-y-2">
              <h3 className="font-bold text-portal-ink">Contract Administration</h3>
              <p className="text-portal-subtext">Employer: Provincial Irrigation Department (Southern Province), Sri Lanka.</p>
              <p className="text-portal-subtext">Engineer: Provincial Director / District Engineer ({p.districtName} DEO).</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'financials' && (
        <div className="card-modern p-6 border border-portal-line bg-white shadow-sm dark:bg-portal-surface space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg font-bold text-portal-ink">
              Comprehensive Financial Ledger & Payment Audits
            </h2>
            <div className="flex items-center gap-2">
              {canDataEntry && (
                <button
                  type="button"
                  onClick={() => setFinancialSpecsModalOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-portal-line bg-white px-3 text-xs font-bold text-portal-ink shadow-sm hover:bg-portal-input dark:bg-portal-surface"
                  title="Edit Contract Sum, Advance Payment, and Retention parameters"
                >
                  <Pencil className="h-3.5 w-3.5 text-portal-muted" />
                  <span>Edit Specs</span>
                </button>
              )}
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingIpc(null);
                    setIpcModalOpen(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Record IPC Claim</span>
                </button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-portal-line bg-portal-canvas text-[10px] font-bold uppercase text-portal-muted">
                <tr>
                  <th className="p-3">Reference / Claim</th>
                  <th className="p-3">Certified Date</th>
                  <th className="p-3 text-right">Claim Amount (LKR)</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3">Voucher / Payment Ref</th>
                  <th className="p-3">Verified By</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-portal-line">
                {ipcs.map((ipc) => (
                  <tr key={ipc.id}>
                    <td className="p-3 font-bold text-portal-ink">{ipc.ipcNumber}</td>
                    <td className="p-3 font-mono">{ipc.certifiedDate}</td>
                    <td className="p-3 text-right font-mono font-bold text-portal-ink">{formatLkr(ipc.amount)}</td>
                    <td className="p-3 text-center">
                      <span className="rounded px-2 py-0.5 text-[9.5px] font-bold uppercase bg-emerald-100 text-emerald-800">
                        {ipc.status}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-portal-ink">{ipc.voucherNumber || 'Under Review'}</span>
                        {ipc.voucherImageUrl && (
                          <button
                            type="button"
                            onClick={() => setLightboxPhoto(ipc.voucherImageUrl!)}
                            className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300"
                            title="View Voucher Slip"
                          >
                            <ImageIcon className="h-3 w-3" /> View Slip
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-portal-subtext">{ipc.verifiedBy}</td>
                    <td className="p-3 text-right">
                      {canManage && (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIpc(ipc);
                              setIpcModalOpen(true);
                            }}
                            className="rounded p-1 text-portal-muted hover:bg-portal-input hover:text-portal-ink"
                            title="Edit IPC"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteIpc(ipc.id)}
                            className="rounded p-1 text-portal-muted hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                            title="Delete IPC"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'weather' && (
        <div className="card-modern p-6 border border-portal-line bg-white shadow-sm dark:bg-portal-surface space-y-4">
          <h2 className="font-heading text-lg font-bold text-portal-ink">
            Hydro-Meteorological Telemetry & Weather Delay Ledger
          </h2>
          <div className="p-4 rounded-xl border border-portal-line bg-portal-canvas/40 space-y-2 text-xs">
            <p className="font-bold text-portal-ink">Telemetry Station: {p.hydrology?.stationName}</p>
            <p className="text-portal-subtext">River Level Recorded: {p.hydrology?.riverLevelMeters} m | Threshold Warning at 3.50 m.</p>
            <p className="text-rose-600 font-bold">Rain Stoppage Cumulative: {p.hydrology?.rainStoppageDays} Days logged with precipitation of {p.hydrology?.totalPrecipitationMm} mm.</p>
          </div>
        </div>
      )}

      {activeTab === 'photos' && (
        <div className="card-modern p-6 border border-portal-line bg-white shadow-sm dark:bg-portal-surface space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-portal-ink">
              All Inspection & Drone Media Gallery
            </h2>
            {canDataEntry && (
              <button
                type="button"
                onClick={() => setPhotoUploadOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-600 px-3 text-xs font-bold text-white"
              >
                <Camera className="h-3.5 w-3.5" /> Upload Inspection Photo
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {(p.inspectionPhotos || []).map((photo) => (
              <div
                key={photo.id}
                onClick={() => setLightboxPhoto(photo.url)}
                className="group relative aspect-video cursor-pointer overflow-hidden rounded-xl border border-portal-line bg-slate-900"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.title}
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Maximize2 className="h-6 w-6 text-white" />
                </div>
                <div className="absolute bottom-2 left-2 right-2">
                  <p className="truncate text-xs font-bold text-white drop-shadow">{photo.title}</p>
                  <p className="text-[10px] text-white/80">{photo.capturedDate}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* INTERACTIVE MODALS FOR DYNAMIC DATA ENTRY                                */}
      {/* ========================================================================= */}

      {/* 1. WEEKLY PROGRESS UPDATE MODAL */}
      {weeklyUpdateOpen && (
        <WeeklyUpdateModal
          project={p}
          onClose={() => setWeeklyUpdateOpen(false)}
          onSuccess={(updated) => {
            setHubProject(updated);
            setWeeklyUpdateOpen(false);
          }}
        />
      )}

      {/* 2. BOQ WEIGHTS / PROGRESS MODAL */}
      {boqModalOpen && (
        <BOQUpdateModal
          project={p}
          boqComponents={boqComponents}
          onClose={() => setBoqModalOpen(false)}
          onSuccess={(updated) => {
            setHubProject(updated);
            setBoqModalOpen(false);
          }}
        />
      )}

      {/* 2.1 SINGLE BOQ ITEM MODAL (ADD / EDIT) */}
      {boqItemModalOpen && (
        <BOQItemModal
          project={p}
          item={editingBoqItem}
          existingItems={boqComponents}
          onClose={() => {
            setBoqItemModalOpen(false);
            setEditingBoqItem(null);
          }}
          onSuccess={(updated) => {
            setHubProject(updated);
            setBoqItemModalOpen(false);
            setEditingBoqItem(null);
          }}
        />
      )}

      {/* 3.0 FINANCIAL SPECS & BUDGET MODAL */}
      {financialSpecsModalOpen && (
        <FinancialSpecsModal
          project={p}
          onClose={() => setFinancialSpecsModalOpen(false)}
          onSuccess={(updated) => {
            setHubProject(updated);
            setFinancialSpecsModalOpen(false);
          }}
        />
      )}

      {/* 3. IPC RECORD / EDIT MODAL */}
      {ipcModalOpen && (
        <IPCRecordModal
          project={p}
          initialIpc={editingIpc}
          onClose={() => {
            setIpcModalOpen(false);
            setEditingIpc(null);
          }}
          onSuccess={(updated) => {
            setHubProject(updated);
            setIpcModalOpen(false);
            setEditingIpc(null);
          }}
        />
      )}

      {/* 3.1 SITE ORDER DIRECTIVE MODAL */}
      {siteOrderModalOpen && (
        <SiteOrderModal
          project={p}
          order={editingSiteOrder}
          onClose={() => {
            setSiteOrderModalOpen(false);
            setEditingSiteOrder(null);
          }}
          onSuccess={(updated) => {
            setHubProject(updated);
            setSiteOrderModalOpen(false);
            setEditingSiteOrder(null);
          }}
        />
      )}

      {/* 3.2 HYDROLOGY & RAIN LOG MODAL */}
      {hydrologyModalOpen && (
        <HydrologyModal
          project={p}
          onClose={() => setHydrologyModalOpen(false)}
          onSuccess={(updated) => {
            setHubProject(updated);
            setHydrologyModalOpen(false);
          }}
        />
      )}

      {/* 3.3 EDIT PROJECT SPECS & DETAILS MODAL */}
      {projectDetailsModalOpen && (
        <ProjectDetailsModal
          project={p}
          onClose={() => setProjectDetailsModalOpen(false)}
          onSuccess={(updated) => {
            setHubProject(updated);
            setProjectDetailsModalOpen(false);
          }}
        />
      )}

      {/* 4. PHOTO UPLOAD MODAL */}
      {photoUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
            <div className="flex items-center justify-between border-b border-portal-line pb-3">
              <h3 className="font-heading text-base font-bold text-portal-ink">
                Upload Site Inspection Photo
              </h3>
              <button
                type="button"
                onClick={() => setPhotoUploadOpen(false)}
                className="rounded-lg p-1 text-portal-muted hover:bg-portal-input"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div
                onClick={() => photoInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handlePhotoUpload(f);
                }}
                className="flex aspect-[16/9] w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary-300 bg-portal-canvas/50 p-4 text-center transition-all hover:border-primary-500 hover:bg-primary-50/30"
              >
                <UploadCloud className="h-8 w-8 text-primary-600" />
                <p className="mt-2 text-xs font-bold text-portal-ink">
                  Click or drag inspection photo here
                </p>
                <p className="text-[10px] text-portal-muted">JPG, PNG, WebP up to 10MB</p>
              </div>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handlePhotoUpload(f);
                }}
              />

              {uploading && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-primary-600">
                    <span>Uploading photo...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-primary-600 transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. FORM IRR/PF-01 DIALOG */}
      {irrFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
            <div className="flex items-center justify-between border-b border-portal-line pb-3">
              <div>
                <h3 className="font-heading text-base font-bold text-portal-ink">
                  Form IRR/PF-01 · Official Irrigation Progress Certificate
                </h3>
                <p className="text-xs text-portal-subtext">Southern Provincial Irrigation Department</p>
              </div>
              <button
                type="button"
                onClick={() => setIrrFormOpen(false)}
                className="rounded-lg p-1 text-portal-muted hover:bg-portal-input"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-xl border border-portal-line bg-portal-canvas p-4 space-y-2">
                <p><strong>Project Code:</strong> {p.code}</p>
                <p><strong>Scheme Name:</strong> {p.name}</p>
                <p><strong>Civil Contractor:</strong> {p.contractor} ({p.contractorRegNo})</p>
                <p><strong>Physical Progress Measured:</strong> {weightedPhysicalCalculated}% (Target: {targetProgress}%)</p>
                <p><strong>Cumulative Financial Certified:</strong> {formatLkr(paidIPCAmount)} ({financialPct}%)</p>
                <p><strong>Signatory Engineer:</strong> {p.engineer}</p>
                <p><strong>Resident Technical Officer:</strong> {p.assignedTO}</p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-portal-line">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white"
                >
                  <Printer className="h-3.5 w-3.5" /> Print IRR/PF-01
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. AUDIT LOG DIALOG */}
      {auditLogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
            <div className="flex items-center justify-between border-b border-portal-line pb-3">
              <h3 className="font-heading text-base font-bold text-portal-ink">
                Audit & Progress Custody Trail
              </h3>
              <button
                type="button"
                onClick={() => setAuditLogOpen(false)}
                className="rounded-lg p-1 text-portal-muted hover:bg-portal-input"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="p-3 rounded-xl border border-portal-line bg-portal-canvas/40 text-xs space-y-1">
                <div className="flex justify-between font-bold text-portal-ink">
                  <span>Last Updated: {p.updatedAt ? new Date(p.updatedAt).toLocaleString() : 'Recent'}</span>
                  <span className="text-primary-600">{p.lastUpdatedBy || 'Eng. M.D. Senaratne (DE)'}</span>
                </div>
                <p className="text-portal-subtext italic">&ldquo;{p.remarks || 'Standard progress inspection logged.'}&rdquo;</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. LIGHTBOX PHOTO MODAL */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="relative max-h-[90vh] max-w-4xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightboxPhoto} alt="Full view" className="max-h-[85vh] rounded-xl object-contain shadow-2xl" />
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute top-3 right-3 rounded-full bg-black/70 p-2 text-white hover:bg-black"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- Helper Component 1: Weekly Progress Update Modal ----------------
function WeeklyUpdateModal({
  project,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const [phys, setPhys] = useState(project.physicalProgress);
  const [fin, setFin] = useState(project.financialProgress);
  const [status, setStatus] = useState(project.status);
  const [remarks, setRemarks] = useState(project.remarks || '');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/hub-projects/${project.id}/data-entry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          physicalProgress: phys,
          financialProgress: fin,
          status,
          remarks,
        }),
      });

      if (!res.ok) throw new Error('Failed to record update');
      const data = await res.json();
      toast.success('Weekly progress recorded!');
      onSuccess(data.project);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <h3 className="font-heading text-base font-bold text-portal-ink">
            Weekly Progress Update · {project.code}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          <div>
            <label className="font-bold uppercase text-portal-muted">Physical Progress (%)</label>
            <div className="mt-1 flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="100"
                step="0.1"
                value={phys}
                onChange={(e) => setPhys(parseFloat(e.target.value) || 0)}
                className="flex-1 accent-primary-600"
              />
              <span className="font-mono font-bold text-portal-ink w-12 text-right">{phys}%</span>
            </div>
          </div>

          <div>
            <label className="font-bold uppercase text-portal-muted">Financial Progress (%)</label>
            <div className="mt-1 flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="100"
                step="0.1"
                value={fin}
                onChange={(e) => setFin(parseFloat(e.target.value) || 0)}
                className="flex-1 accent-emerald-600"
              />
              <span className="font-mono font-bold text-portal-ink w-12 text-right">{fin}%</span>
            </div>
          </div>

          <div>
            <label className="font-bold uppercase text-portal-muted">Scheme Operational Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as HubProject['status'])}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold text-portal-ink outline-none"
            >
              <option value="on_track">On Track</option>
              <option value="monitoring">Monitoring</option>
              <option value="near_completion">Near Completion</option>
              <option value="delayed">Delayed</option>
              <option value="on_hold">On Hold</option>
            </select>
          </div>

          <div>
            <label className="font-bold uppercase text-portal-muted">Inspection Notes / Remarks</label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="mt-1 w-full rounded-xl border border-portal-line bg-portal-input p-3 font-medium text-portal-ink outline-none"
              placeholder="e.g. Concrete lining left canal bank completed up to Ch. 2+450..."
              required
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-xl border border-portal-line px-4 font-bold text-portal-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-slate-900 px-5 font-bold text-white hover:bg-black disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Helper Component 2: BOQ Update Modal (Add, Edit, Delete, Recalculate) ----------------
function BOQUpdateModal({
  project,
  boqComponents,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  boqComponents: BOQComponent[];
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const [items, setItems] = useState<BOQComponent[]>(
    boqComponents.length > 0
      ? boqComponents
      : [
          {
            id: 'boq-1',
            itemCode: 'BOQ Items 1.01 - 1.10',
            name: '1.0 Site Demarcation & Foundation Works',
            description: '',
            weight: 20.0,
            targetProgress: 100.0,
            actualProgress: 0.0,
            weightedActual: 0.0,
            statusTag: 'IN PROGRESS',
            statusTone: 'info',
            notes: 'Initial site preparation and excavation',
          },
        ]
  );
  const [saving, setSaving] = useState(false);

  // Dynamic formula preview: P = sum(Wi * Ci) / 100
  const liveTotal = useMemo(() => {
    return items.reduce((acc, b) => acc + ((Number(b.weight) || 0) * (Number(b.actualProgress) || 0)) / 100, 0);
  }, [items]);

  const totalWeight = useMemo(() => {
    return items.reduce((acc, b) => acc + (Number(b.weight) || 0), 0);
  }, [items]);

  function handleAddComponent() {
    const nextIdx = items.length + 1;
    const newItem: BOQComponent = {
      id: `boq-${Date.now().toString(36)}`,
      itemCode: `BOQ Items ${nextIdx}.01 - ${nextIdx}.15`,
      name: `${nextIdx}.0 Structural & Ancillary Works Component`,
      description: 'Scheduled construction component per approved engineering drawings',
      weight: 10.0,
      targetProgress: 100.0,
      actualProgress: 0.0,
      weightedActual: 0.0,
      statusTag: 'IN PROGRESS',
      statusTone: 'info',
      notes: 'Work commencing per approved quality plan',
    };
    setItems([...items, newItem]);
  }

  function handleDeleteComponent(id: string) {
    if (items.length <= 1) {
      toast.error('Project must retain at least one BOQ component');
      return;
    }
    setItems(items.filter((b) => b.id !== id));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/hub-projects/${project.id}/boq`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ boqComponents: items }),
      });

      if (!res.ok) throw new Error('Failed to update BOQ');
      const data = await res.json();
      toast.success(`BOQ Components updated! Physical Progress recalculated to: ${liveTotal.toFixed(1)}%`);
      onSuccess(data.project);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating BOQ';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <div>
            <h3 className="font-heading text-base font-bold text-portal-ink flex items-center gap-2">
              <Sliders className="h-4 w-4 text-primary-600" />
              Manage & Calculate BOQ Work Components
            </h3>
            <p className="text-xs text-portal-subtext">
              Dynamic Engineering Formula: P = Σ (Wi × Ci) | Weights should sum to 100%
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-portal-ink">
              Component Items ({items.length})
            </span>
            <button
              type="button"
              onClick={handleAddComponent}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary-600 px-3 text-[11px] font-bold text-white hover:bg-primary-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add BOQ Component</span>
            </button>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl border border-portal-line bg-portal-canvas/50 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-1 items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx] = { ...copy[idx], name: e.target.value };
                        setItems(copy);
                      }}
                      className="h-8 flex-1 rounded-lg border border-portal-line bg-white px-2.5 font-bold text-portal-ink text-xs"
                      placeholder="BOQ Component Name"
                      required
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.itemCode || ''}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx] = { ...copy[idx], itemCode: e.target.value };
                        setItems(copy);
                      }}
                      className="h-8 w-44 rounded-lg border border-portal-line bg-white px-2 font-mono text-[11px]"
                      placeholder="e.g. BOQ Items 1.01 - 1.14"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteComponent(item.id)}
                      className="rounded-lg p-1.5 text-portal-muted hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                      title="Delete BOQ Component"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-portal-muted">Weight Wi (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={item.weight}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        const copy = [...items];
                        copy[idx] = { ...copy[idx], weight: val };
                        setItems(copy);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-portal-line bg-white px-2 font-mono font-bold text-portal-ink"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-portal-muted">Target Progress (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={item.targetProgress}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        const copy = [...items];
                        copy[idx] = { ...copy[idx], targetProgress: val };
                        setItems(copy);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-portal-line bg-white px-2 font-mono text-portal-muted"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-portal-muted">Actual Ci (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={item.actualProgress}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        const copy = [...items];
                        copy[idx] = { ...copy[idx], actualProgress: val };
                        setItems(copy);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-portal-line bg-white px-2 font-mono font-extrabold text-primary-700"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-portal-muted">Status Tag</label>
                    <select
                      value={item.statusTag || 'IN PROGRESS'}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx] = { ...copy[idx], statusTag: e.target.value };
                        setItems(copy);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-portal-line bg-white px-2 font-bold text-[11px]"
                    >
                      <option value="IN PROGRESS">IN PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="ON TRACK">ON TRACK</option>
                      <option value="CURING IN PROGRESS">CURING IN PROGRESS</option>
                      <option value="DELAYED - WORKSHOP">DELAYED - WORKSHOP</option>
                      <option value="AHEAD (+5%)">AHEAD (+5%)</option>
                      <option value="MOBILIZED">MOBILIZED</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-portal-muted">
                    Inspection & Quality Assurance Notes
                  </label>
                  <input
                    type="text"
                    value={item.notes || ''}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...copy[idx], notes: e.target.value };
                      setItems(copy);
                    }}
                    placeholder="e.g. 28-day cube strength verified; compaction test certified..."
                    className="mt-1 h-8 w-full rounded-lg border border-portal-line bg-white px-2.5 text-[11px]"
                  />
                </div>

                <div className="flex justify-between border-t border-portal-line/60 pt-2 text-[10.5px]">
                  <span className="text-portal-muted">
                    Calculation: ({item.weight}% × {item.actualProgress}%) / 100
                  </span>
                  <span className="font-mono font-bold text-primary-600">
                    Component Weighted: {(((item.weight || 0) * (item.actualProgress || 0)) / 100).toFixed(2)}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Dynamic Sum Preview */}
          <div className="rounded-xl border border-primary-200 bg-primary-50 p-4 text-primary-900 dark:border-primary-900 dark:bg-primary-950 dark:text-primary-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium">Cumulative BOQ Weight: <span className="font-mono font-bold">{totalWeight.toFixed(1)}%</span> (Expected: 100%)</p>
              <p className="text-[11px] font-bold">Dynamic Physical Progress: Σ (Wi × Ci)</p>
            </div>
            <div className="text-right">
              <span className="font-heading text-2xl font-black text-primary-700 dark:text-primary-300">
                {liveTotal.toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-portal-line px-4 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-primary-600 px-5 font-bold text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {saving ? 'Applying...' : 'Apply & Recalculate Progress'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Helper Component 2.1: Single BOQ Component Modal (Add & Edit) ----------------
function BOQItemModal({
  project,
  item,
  existingItems,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  item: BOQComponent | null;
  existingItems: BOQComponent[];
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const isEdit = !!item;
  const [name, setName] = useState(item?.name || '');
  const [itemCode, setItemCode] = useState(
    item?.itemCode || `BOQ Items ${(existingItems.length + 1)}.01 - ${(existingItems.length + 1)}.10`
  );
  const [weight, setWeight] = useState(item?.weight ?? 15.0);
  const [targetProgress, setTargetProgress] = useState(item?.targetProgress ?? 100.0);
  const [actualProgress, setActualProgress] = useState(item?.actualProgress ?? 0.0);
  const [statusTag, setStatusTag] = useState(item?.statusTag || 'IN PROGRESS');
  const [notes, setNotes] = useState(item?.notes || '');
  const [saving, setSaving] = useState(false);

  const weightedActual = useMemo(() => {
    return Math.round(((Number(weight) || 0) * (Number(actualProgress) || 0)) / 100 * 100) / 100;
  }, [weight, actualProgress]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const w = Number(weight) || 0;
      const act = Number(actualProgress) || 0;
      const tgt = Number(targetProgress) || 0;

      let updatedList: BOQComponent[];
      if (isEdit && item) {
        updatedList = existingItems.map((b) =>
          b.id === item.id
            ? {
                ...b,
                name,
                itemCode,
                weight: w,
                targetProgress: tgt,
                actualProgress: act,
                weightedActual: Math.round(((w * act) / 100) * 100) / 100,
                statusTag,
                notes,
              }
            : b
        );
      } else {
        const newItem: BOQComponent = {
          id: `boq-${Date.now().toString(36)}`,
          itemCode,
          name,
          description: '',
          weight: w,
          targetProgress: tgt,
          actualProgress: act,
          weightedActual: Math.round(((w * act) / 100) * 100) / 100,
          statusTag,
          statusTone: 'info',
          notes,
        };
        updatedList = [...existingItems, newItem];
      }

      const res = await fetch(`/api/hub-projects/${project.id}/boq`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ boqComponents: updatedList }),
      });

      if (!res.ok) throw new Error(isEdit ? 'Failed to update BOQ component' : 'Failed to add BOQ component');
      const data = await res.json();
      toast.success(isEdit ? 'BOQ Component updated & recalculated!' : 'New BOQ Component added & recalculated!');
      onSuccess(data.project);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <h3 className="font-heading text-base font-bold text-portal-ink flex items-center gap-2">
            <Sliders className="h-4 w-4 text-primary-600" />
            {isEdit ? 'Edit BOQ Work Component' : 'Add New BOQ Work Component'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Component Name & Scope</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 1.0 Site Demarcation & Foundation Preparation"
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold text-portal-ink"
              required
            />
          </div>

          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">BOQ Item Reference Code</label>
            <input
              type="text"
              value={itemCode}
              onChange={(e) => setItemCode(e.target.value)}
              placeholder="e.g. BOQ Items 1.01 - 1.10"
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-portal-ink"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Weight (Wi %)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={weight}
                onChange={(e) => setWeight(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold"
                required
              />
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Target %</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={targetProgress}
                onChange={(e) => setTargetProgress(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono"
                required
              />
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Actual (Ci %)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={actualProgress}
                onChange={(e) => setActualProgress(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold text-portal-ink"
                required
              />
            </div>
          </div>

          {/* Formula preview card */}
          <div className="rounded-xl border border-portal-line bg-portal-canvas/70 p-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-portal-subtext">Weighted Actual Contribution:</span>
            <span className="font-mono text-sm font-black text-primary-600">
              {weightedActual}%
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Status Tag</label>
              <select
                value={statusTag}
                onChange={(e) => setStatusTag(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold"
              >
                <option value="COMPLETED">COMPLETED</option>
                <option value="ON TRACK">ON TRACK</option>
                <option value="IN PROGRESS">IN PROGRESS</option>
                <option value="CURING IN PROGRESS">CURING IN PROGRESS</option>
                <option value="MOBILIZED">MOBILIZED</option>
                <option value="DELAYED - WORKSHOP">DELAYED - WORKSHOP</option>
                <option value="AHEAD (+5%)">AHEAD (+5%)</option>
              </select>
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Inspection / Quality Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Passed slump & geo-stability tests"
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-portal-line px-4 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-primary-600 px-5 font-bold text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Component'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Helper Component 2.2: Financial Specs / Ledger Settings Modal ----------------
function FinancialSpecsModal({
  project,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const [budgetAllocated, setBudgetAllocated] = useState(project.budgetAllocated || 110000000);
  const [advanceLimitPercent, setAdvanceLimitPercent] = useState(project.advanceLimitPercent ?? 20.0);
  const [advancePaidAmount, setAdvancePaidAmount] = useState(project.advancePaidAmount ?? 28500000);
  const [advanceRecoveredPercent, setAdvanceRecoveredPercent] = useState(project.advanceRecoveredPercent ?? 40.0);
  const [retentionPercent, setRetentionPercent] = useState(project.retentionPercent ?? 5.0);
  const [saving, setSaving] = useState(false);

  // Live preview calculations
  const netAdvance = useMemo(() => {
    const recovered = Math.round((Number(advancePaidAmount) * Number(advanceRecoveredPercent)) / 100);
    return Math.max(0, Number(advancePaidAmount) - recovered);
  }, [advancePaidAmount, advanceRecoveredPercent]);

  const paidIpcsSum = useMemo(() => {
    return (project.ipcs || [])
      .filter((i) => i.status === 'PAID')
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
  }, [project.ipcs]);

  const liveTotalDisbursed = paidIpcsSum + netAdvance;
  const liveFinancialPct = budgetAllocated > 0 ? Math.round((liveTotalDisbursed / budgetAllocated) * 1000) / 10 : 0;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const retentionHeldAmount = Math.round(paidIpcsSum * (Number(retentionPercent) / 100));
      const res = await fetch('/api/hub-projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: project.id,
          updates: {
            budgetAllocated: Number(budgetAllocated) || 0,
            advanceLimitPercent: Number(advanceLimitPercent) || 0,
            advancePaidAmount: Number(advancePaidAmount) || 0,
            advanceRecoveredPercent: Number(advanceRecoveredPercent) || 0,
            retentionPercent: Number(retentionPercent) || 5.0,
            retentionHeldAmount,
          },
        }),
      });

      if (!res.ok) throw new Error('Failed to update financial specs');
      const data = await res.json();
      toast.success('Financial ledger settings updated! Real-time progress bar recalculated.');
      onSuccess(data.project);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <h3 className="font-heading text-base font-bold text-portal-ink flex items-center gap-2">
            <FileCheck className="h-4 w-4 text-emerald-600" />
            Edit Financial Ledger & Contract Budget Specs
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">
              Total Contract Sum / Allocated Budget (LKR)
            </label>
            <input
              type="number"
              value={budgetAllocated}
              onChange={(e) => setBudgetAllocated(parseFloat(e.target.value) || 0)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold text-portal-ink"
              required
            />
            <p className="mt-0.5 text-[9.5px] text-portal-muted">{formatLkr(budgetAllocated)}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">
                Mobilization Advance Paid (LKR)
              </label>
              <input
                type="number"
                value={advancePaidAmount}
                onChange={(e) => setAdvancePaidAmount(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold"
                required
              />
              <p className="mt-0.5 text-[9.5px] text-portal-muted">{formatLkr(advancePaidAmount)}</p>
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">
                Advance Recovered (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={advanceRecoveredPercent}
                onChange={(e) => setAdvanceRecoveredPercent(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold"
                required
              />
              <p className="mt-0.5 text-[9.5px] text-portal-muted">Net Advance: {formatLkr(netAdvance)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">
                Advance Limit (%)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                value={advanceLimitPercent}
                onChange={(e) => setAdvanceLimitPercent(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono"
                required
              />
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">
                Retention Rate (%)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="20"
                value={retentionPercent}
                onChange={(e) => setRetentionPercent(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono"
                required
              />
            </div>
          </div>

          {/* Real-time calculated preview */}
          <div className="rounded-xl border border-portal-line bg-portal-canvas/80 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-portal-ink">
              <span>Projected Total Disbursed:</span>
              <span className="font-mono text-emerald-600">{formatLkr(liveTotalDisbursed)} ({liveFinancialPct}%)</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700 flex">
              <div
                className="h-full bg-teal-500"
                style={{ width: `${Math.min(100, (netAdvance / budgetAllocated) * 100)}%` }}
              />
              <div
                className="h-full bg-emerald-600"
                style={{ width: `${Math.min(100, (paidIpcsSum / budgetAllocated) * 100)}%` }}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-portal-line px-4 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-emerald-600 px-5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Save Financial Specs'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Helper Component 3: IPC Record & Edit Modal ----------------
function IPCRecordModal({
  project,
  initialIpc,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  initialIpc?: IPCEntry | null;
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const isEdit = !!initialIpc;
  const [num, setNum] = useState(
    initialIpc?.ipcNumber ||
      `IPC #${((project.ipcs || []).length + 1).toString().padStart(2, '0')} (Interim)`
  );
  const [amount, setAmount] = useState(initialIpc?.amount || 18500000);
  const [status, setStatus] = useState<'PAID' | 'UNDER DE REVIEW'>(
    initialIpc?.status === 'PAID' ? 'PAID' : 'UNDER DE REVIEW'
  );
  const [voucher, setVoucher] = useState(initialIpc?.voucherNumber || '#GAL-912');
  const [voucherImageUrl, setVoucherImageUrl] = useState(initialIpc?.voucherImageUrl || '');
  const [uploadingVoucher, setUploadingVoucher] = useState(false);
  const voucherFileInputRef = useRef<HTMLInputElement | null>(null);

  const [certifiedDate, setCertifiedDate] = useState(
    initialIpc?.certifiedDate ||
      new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  );
  const [verifiedBy, setVerifiedBy] = useState(
    initialIpc?.verifiedBy || 'Eng. TO J.K. Perera'
  );
  const [remarks, setRemarks] = useState(initialIpc?.remarks || '');
  const [saving, setSaving] = useState(false);

  async function handleVoucherUpload(file: File) {
    if (!file) return;
    setUploadingVoucher(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`/api/hub-projects/${project.id}/voucher-upload`, {
        method: 'POST',
        body: fd,
      });
      if (!res.ok) throw new Error('Voucher upload failed');
      const data = await res.json();
      setVoucherImageUrl(data.url);
      if (!voucher || voucher === '#GAL-912') {
        setVoucher(`#GAL-VCH-${Date.now().toString().slice(-4)}`);
      }
      toast.success('Voucher payment slip uploaded successfully!');
    } catch {
      toast.error('Failed to upload voucher image');
    } finally {
      setUploadingVoucher(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = `/api/hub-projects/${project.id}/ipc`;
      const method = isEdit ? 'PUT' : 'POST';
      const body = isEdit
        ? {
            ipcId: initialIpc.id,
            updates: {
              ipcNumber: num,
              amount: Number(amount) || 0,
              status,
              certifiedDate,
              paidDate: status === 'PAID' ? (initialIpc?.paidDate || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })) : undefined,
              voucherNumber: status === 'PAID' ? voucher : undefined,
              voucherImageUrl: voucherImageUrl || undefined,
              verifiedBy,
              remarks,
            },
          }
        : {
            ipcNumber: num,
            amount: Number(amount) || 0,
            status,
            certifiedDate,
            paidDate: status === 'PAID' ? new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : undefined,
            voucherNumber: status === 'PAID' ? voucher : undefined,
            voucherImageUrl: voucherImageUrl || undefined,
            verifiedBy,
            remarks,
          };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error(isEdit ? 'Failed to update IPC' : 'Failed to record IPC');
      const data = await res.json();
      toast.success(isEdit ? 'IPC Certificate updated!' : 'IPC Certificate logged & disbursed!');
      onSuccess(data.project);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <h3 className="font-heading text-base font-bold text-portal-ink">
            {isEdit ? 'Edit IPC Interim Payment Certificate' : 'Record IPC Interim Payment Certificate'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">IPC Reference / Title</label>
            <input
              type="text"
              value={num}
              onChange={(e) => setNum(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold text-portal-ink"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Certified Amount (LKR)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold text-portal-ink"
                required
              />
              <p className="mt-0.5 text-[9.5px] text-portal-muted">{formatLkr(amount)}</p>
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Certified Date</label>
              <input
                type="text"
                value={certifiedDate}
                onChange={(e) => setCertifiedDate(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Payment Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'PAID' | 'UNDER DE REVIEW')}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold"
              >
                <option value="PAID">PAID</option>
                <option value="UNDER DE REVIEW">UNDER DE REVIEW</option>
              </select>
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Payment Voucher Ref</label>
              <input
                type="text"
                value={voucher}
                onChange={(e) => setVoucher(e.target.value)}
                disabled={status !== 'PAID'}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold disabled:opacity-40"
                placeholder="#GAL-912"
              />
            </div>
          </div>

          {/* Voucher Receipt Slip Upload */}
          <div className="rounded-xl border border-dashed border-portal-line bg-portal-canvas/40 p-3">
            <div className="flex items-center justify-between mb-2">
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px] flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-emerald-600" />
                Voucher / Payment Slip Photo (Optional)
              </label>
              {voucherImageUrl && (
                <button
                  type="button"
                  onClick={() => setVoucherImageUrl('')}
                  className="text-[10px] font-bold text-rose-600 hover:underline"
                >
                  Remove Slip
                </button>
              )}
            </div>

            {voucherImageUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-portal-line bg-white p-2 dark:bg-portal-surface">
                <img
                  src={voucherImageUrl}
                  alt="Voucher slip"
                  className="h-14 w-20 rounded object-cover border border-portal-line"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-bold text-portal-ink">Voucher Receipt Attached</p>
                  <p className="font-mono text-[9.5px] text-portal-muted truncate">{voucherImageUrl}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  ref={voucherFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleVoucherUpload(f);
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingVoucher}
                  onClick={() => voucherFileInputRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-portal-line bg-white px-3 text-[11px] font-bold text-portal-ink shadow-sm hover:bg-portal-canvas dark:bg-portal-surface disabled:opacity-50"
                >
                  <UploadCloud className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{uploadingVoucher ? 'Uploading Slip...' : 'Upload Voucher Slip (Image/PDF)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVoucherImageUrl('/districts/galle-thumb.webp');
                    if (!voucher) setVoucher('#GAL-VCH-882');
                    toast.success('Sample voucher slip attached!');
                  }}
                  className="text-[10px] text-portal-muted hover:text-portal-ink underline font-medium"
                >
                  Sample Slip
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Verified By (Engineer / TO)</label>
            <input
              type="text"
              value={verifiedBy}
              onChange={(e) => setVerifiedBy(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs"
            />
          </div>

          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Measurement Valuation Remarks</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Concrete crest pour & dowel anchoring certified"
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-portal-line px-4 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-emerald-600 px-5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Record IPC Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Helper Component 4: Site Order Modal (Add & Edit) ----------------
function SiteOrderModal({
  project,
  order,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  order?: SiteOrderDirective | null;
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const isEdit = !!order;
  const [refNo, setRefNo] = useState(
    order?.referenceNo ||
      `SP/IRR/${(project.districtSlug || 'GAL').toUpperCase()}/SO/${new Date().getFullYear()}/${(
        (project.siteOrders || []).length + 1
      ).toString().padStart(2, '0')}`
  );
  const [title, setTitle] = useState(order?.title || '');
  const [badge, setBadge] = useState<SiteOrderDirective['badge']>(
    order?.badge || 'ISSUED TO CONTRACTOR'
  );
  const [date, setDate] = useState(
    order?.date ||
      new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  );
  const [signatory, setSignatory] = useState(
    order?.signatory || `Eng. M.D. Senaratne (DE) | Field density test result certified`
  );
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = `/api/hub-projects/${project.id}/site-orders`;
      const method = isEdit ? 'PUT' : 'POST';
      const body = isEdit
        ? { orderId: order.id, updates: { referenceNo: refNo, title, badge, date, signatory } }
        : { referenceNo: refNo, title, badge, date, signatory };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error(isEdit ? 'Failed to update directive' : 'Failed to add directive');
      const data = await res.json();
      toast.success(isEdit ? 'Directive updated!' : 'Directive issued & logged in register!');
      onSuccess(data.project);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <h3 className="font-heading text-base font-bold text-portal-ink flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary-600" />
            {isEdit ? 'Edit Departmental Directive / Site Order' : 'Issue New Directive / Site Order'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Reference Number</label>
            <input
              type="text"
              value={refNo}
              onChange={(e) => setRefNo(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold"
              required
            />
          </div>

          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Classification / Badge</label>
            <select
              value={badge}
              onChange={(e) => setBadge(e.target.value as SiteOrderDirective['badge'])}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold"
            >
              <option value="ISSUED TO CONTRACTOR">ISSUED TO CONTRACTOR</option>
              <option value="RECEIVED CONTRACTOR">RECEIVED CONTRACTOR</option>
              <option value="MANDATORY ACTION">MANDATORY ACTION</option>
            </select>
          </div>

          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Directive Title & Summary</label>
            <textarea
              rows={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-portal-line bg-portal-input p-2.5 font-medium"
              placeholder="e.g. Verification of Structural Quality & Compaction Tests"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Date</label>
              <input
                type="text"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono"
                required
              />
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Signatory / Details</label>
              <input
                type="text"
                value={signatory}
                onChange={(e) => setSignatory(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3"
                placeholder="Eng. Name (DE)"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-portal-line px-4 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-slate-900 px-5 font-bold text-white hover:bg-black dark:bg-primary-600 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Issue Directive'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Helper Component 5: Hydrology & Rain Log Modal ----------------
function HydrologyModal({
  project,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const hydro = project.hydrology;
  const [stationName, setStationName] = useState(
    hydro?.stationName || `${project.districtName || 'District'} Basin Telemetry Stn #02`
  );
  const [riverLevel, setRiverLevel] = useState<number>(hydro?.riverLevelMeters ?? 2.68);
  const [safeMargin, setSafeMargin] = useState<number>(hydro?.safeMarginMeters ?? 0.82);
  const [rainDays, setRainDays] = useState<number>(hydro?.rainStoppageDays ?? 6);
  const [precipitation, setPrecipitation] = useState<number>(hydro?.totalPrecipitationMm ?? 210);
  const [eotStatus, setEotStatus] = useState(hydro?.eotClaimStatus || 'NO ACTIVE CLAIM');
  const [eotNote, setEotNote] = useState(
    hydro?.eotNote ||
      'Contractor currently deploying additional 4-hour catch-up night shift for radial gate assembly to avoid triggering Extension of Time penalty clauses.'
  );
  const [clause, setClause] = useState(hydro?.clauseReference || 'Sec 44.1');
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/hub-projects/${project.id}/hydrology`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stationName,
          riverLevelMeters: Number(riverLevel) || 0,
          safeMarginMeters: Number(safeMargin) || 0,
          rainStoppageDays: Number(rainDays) || 0,
          totalPrecipitationMm: Number(precipitation) || 0,
          eotClaimStatus: eotStatus,
          eotNote,
          clauseReference: clause,
        }),
      });

      if (!res.ok) throw new Error('Failed to update hydrology');
      const data = await res.json();
      toast.success('Hydrology & Rain Gauge Log saved!');
      onSuccess(data.project);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <div>
            <h3 className="font-heading text-base font-bold text-portal-ink flex items-center gap-2">
              <Waves className="h-4 w-4 text-sky-600" />
              Hydrology & Rain Gauge Telemetry Log
            </h3>
            <p className="text-xs text-portal-subtext">Record river water level, precipitation & weather delay</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Telemetry Station Name</label>
            <input
              type="text"
              value={stationName}
              onChange={(e) => setStationName(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold text-portal-ink"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">River Gauge Level (m)</label>
              <input
                type="number"
                step="0.01"
                value={riverLevel}
                onChange={(e) => setRiverLevel(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold text-portal-ink"
                required
              />
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Safe Margin (m)</label>
              <input
                type="number"
                step="0.01"
                value={safeMargin}
                onChange={(e) => setSafeMargin(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold text-emerald-700"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Rain Stoppage (Days)</label>
              <input
                type="number"
                value={rainDays}
                onChange={(e) => setRainDays(parseInt(e.target.value, 10) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold text-rose-600"
                required
              />
            </div>
            <div>
              <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Total Precipitation (mm)</label>
              <input
                type="number"
                value={precipitation}
                onChange={(e) => setPrecipitation(parseFloat(e.target.value) || 0)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold text-portal-ink"
                required
              />
            </div>
          </div>

          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">EOT (Extension of Time) Claim Status</label>
            <select
              value={eotStatus}
              onChange={(e) => setEotStatus(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold text-portal-ink"
            >
              <option value="NO ACTIVE CLAIM">NO ACTIVE CLAIM</option>
              <option value="UNDER DE REVIEW">UNDER DE REVIEW</option>
              <option value="EXTENSION APPROVED">EXTENSION APPROVED</option>
              <option value="CLAIM REJECTED">CLAIM REJECTED</option>
            </select>
          </div>

          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">EOT Claim Note / Contractor Remarks</label>
            <textarea
              rows={3}
              value={eotNote}
              onChange={(e) => setEotNote(e.target.value)}
              className="mt-1 w-full rounded-xl border border-portal-line bg-portal-input p-2.5 text-xs text-portal-ink font-medium"
              placeholder="Describe adverse weather impacts, contractor catch-up shifts, or EOT claim reasons..."
            />
          </div>

          <div>
            <label className="font-bold uppercase tracking-wider text-portal-muted text-[10px]">Allowable Weather Clause Reference</label>
            <input
              type="text"
              value={clause}
              onChange={(e) => setClause(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-xs"
              placeholder="e.g. Sec 44.1"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-portal-line px-4 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-sky-600 px-5 font-bold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Hydrology Log'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Helper Component 6: Full Project Details & Metadata Modal ----------------
function ProjectDetailsModal({
  project,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const [name, setName] = useState(project.name);
  const [sinhalaTitle, setSinhalaTitle] = useState(project.sinhalaTitle || '');
  const [tamilTitle, setTamilTitle] = useState(project.tamilTitle || '');
  const [code, setCode] = useState(project.code);
  const [projectType, setProjectType] = useState(project.projectType || 'Irrigation Rehabilitation');
  const [subDivision, setSubDivision] = useState(project.subDivision || '');
  const [riverBasin, setRiverBasin] = useState(project.riverBasin || '');
  const [waterCriticality, setWaterCriticality] = useState(
    project.waterCriticality || 'HIGH WATER CRITICALITY'
  );
  const [status, setStatus] = useState(project.status || 'on_track');
  const [contractor, setContractor] = useState(project.contractor || '');
  const [contractorRegNo, setContractorRegNo] = useState(project.contractorRegNo || '');
  const [engineer, setEngineer] = useState(project.engineer || '');
  const [assignedTO, setAssignedTO] = useState(project.assignedTO || '');
  const [budgetAllocated, setBudgetAllocated] = useState(project.budgetAllocated || 0);
  const [targetProgress, setTargetProgress] = useState(
    project.targetProgress ?? project.targetPhysicalProgress ?? 68.5
  );
  const [advancePaidAmount, setAdvancePaidAmount] = useState(project.advancePaidAmount ?? 28500000);
  const [advanceRecoveredPercent, setAdvanceRecoveredPercent] = useState(
    project.advanceRecoveredPercent ?? 40.0
  );
  const [startDate, setStartDate] = useState(project.startDate || '2026-01-15');
  const [endDate, setEndDate] = useState(project.endDate || '2026-11-30');
  const [scheduleRevision, setScheduleRevision] = useState(
    project.scheduleRevision || 'Rev 0 | Nil Cost Overrun'
  );
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/hub-projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: project.id,
          updates: {
            name,
            sinhalaTitle,
            tamilTitle,
            code,
            projectType,
            subDivision,
            riverBasin,
            waterCriticality,
            status,
            contractor,
            contractorRegNo,
            engineer,
            assignedTO,
            budgetAllocated: Number(budgetAllocated) || 0,
            targetProgress: Number(targetProgress) || 0,
            targetPhysicalProgress: Number(targetProgress) || 0,
            advancePaidAmount: Number(advancePaidAmount) || 0,
            advanceRecoveredPercent: Number(advanceRecoveredPercent) || 0,
            startDate,
            endDate,
            scheduleRevision,
            scheduleWindow: `${startDate} - ${endDate}`,
          },
        }),
      });

      if (!res.ok) throw new Error('Failed to update project details');
      const data = await res.json();
      toast.success('Project specifications, metadata & budget updated!');
      onSuccess(data.project);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating project';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <div>
            <h3 className="font-heading text-base font-bold text-portal-ink flex items-center gap-2">
              <Pencil className="h-4 w-4 text-primary-600" />
              Edit Project Specifications, Metadata & Schedule
            </h3>
            <p className="text-xs text-portal-subtext">
              Configure engineering details, trilingual titles, personnel, contractors, and budget
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
          {/* Section 1: Trilingual Titles */}
          <div className="rounded-xl border border-portal-line bg-portal-canvas/40 p-4 space-y-3">
            <h4 className="font-bold text-portal-ink text-xs uppercase tracking-wider">
              Project Titles (Trilingual) & Identification
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="text-[10px] uppercase font-bold text-portal-muted">English Project Title</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-bold text-portal-ink text-xs"
                  required
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Project Code</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-mono font-bold"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Sinhala Title (සිංහල නාමය)</label>
                <input
                  type="text"
                  value={sinhalaTitle}
                  onChange={(e) => setSinhalaTitle(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 text-xs"
                  placeholder="e.g. බද්දේගම අමුණ ප්‍රතිසංස්කරණය..."
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Tamil Title (தமிழ் தலைப்பு)</label>
                <input
                  type="text"
                  value={tamilTitle}
                  onChange={(e) => setTamilTitle(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 text-xs"
                  placeholder="e.g. பத்தேகம அணைக்கட்டு புனரமைப்பு..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Project Type / Scheme</label>
                <input
                  type="text"
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-medium"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Water Criticality Priority</label>
                <select
                  value={waterCriticality}
                  onChange={(e) => setWaterCriticality(e.target.value as any)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-bold"
                >
                  <option value="HIGH WATER CRITICALITY">HIGH WATER CRITICALITY</option>
                  <option value="MODERATE CRITICALITY">MODERATE CRITICALITY</option>
                  <option value="NORMAL SEASONAL">NORMAL SEASONAL</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Operational Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-bold"
                >
                  <option value="on_track">On Track</option>
                  <option value="delayed">Delayed</option>
                  <option value="near_completion">Near Completion</option>
                  <option value="monitoring">Monitoring</option>
                  <option value="on_hold">On Hold</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: District, Basin, Contractor & Personnel */}
          <div className="rounded-xl border border-portal-line bg-portal-canvas/40 p-4 space-y-3">
            <h4 className="font-bold text-portal-ink text-xs uppercase tracking-wider">
              Location, Contractor & Assigned Personnel
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Sub-Division</label>
                <input
                  type="text"
                  value={subDivision}
                  onChange={(e) => setSubDivision(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3"
                  placeholder="e.g. Baddegama Sub-Div"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">River Basin / Telemetry</label>
                <input
                  type="text"
                  value={riverBasin}
                  onChange={(e) => setRiverBasin(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3"
                  placeholder="e.g. Gin Ganga Basin #44"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Civil Contractor Name</label>
                <input
                  type="text"
                  value={contractor}
                  onChange={(e) => setContractor(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-bold"
                  placeholder="e.g. Ceylon Infra Works Ltd"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Contractor Reg & Agreement No</label>
                <input
                  type="text"
                  value={contractorRegNo}
                  onChange={(e) => setContractorRegNo(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-mono text-[11px]"
                  placeholder="e.g. C1 / AGR/GAL/2026/04"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Lead District Engineer (DE)</label>
                <input
                  type="text"
                  value={engineer}
                  onChange={(e) => setEngineer(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3"
                  placeholder="e.g. Eng. M.D. Senaratne (DE)"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Assigned Technical Officer (TO)</label>
                <input
                  type="text"
                  value={assignedTO}
                  onChange={(e) => setAssignedTO(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3"
                  placeholder="e.g. TO: J.K. Perera (ENG-TO-7104)"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Schedule Window & Budget */}
          <div className="rounded-xl border border-portal-line bg-portal-canvas/40 p-4 space-y-3">
            <h4 className="font-bold text-portal-ink text-xs uppercase tracking-wider">
              Schedule Window & Financial Allocation
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Contract Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-mono"
                  required
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Contract End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-mono"
                  required
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Schedule Revision Tag</label>
                <input
                  type="text"
                  value={scheduleRevision}
                  onChange={(e) => setScheduleRevision(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 text-xs"
                  placeholder="e.g. Rev 0 | Nil Cost Overrun"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="text-[10px] uppercase font-bold text-portal-muted">Total Budget Allocated (LKR)</label>
                <input
                  type="number"
                  value={budgetAllocated}
                  onChange={(e) => setBudgetAllocated(parseFloat(e.target.value) || 0)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-mono font-bold"
                  required
                />
                <p className="mt-0.5 text-[9.5px] text-portal-muted">{formatLkr(budgetAllocated)}</p>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Target Physical %</label>
                <input
                  type="number"
                  step="0.5"
                  value={targetProgress}
                  onChange={(e) => setTargetProgress(parseFloat(e.target.value) || 0)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-mono font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-portal-muted">Advance Paid (LKR)</label>
                <input
                  type="number"
                  value={advancePaidAmount}
                  onChange={(e) => setAdvancePaidAmount(parseFloat(e.target.value) || 0)}
                  className="mt-1 h-9 w-full rounded-lg border border-portal-line bg-white px-3 font-mono font-bold"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-portal-line px-4 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-primary-600 px-5 font-bold text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Specifications & Data'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
