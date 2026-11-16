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

  // Forms state
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const canManage = isAdminRole(user.role);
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

  const targetProgress = p.targetPhysicalProgress ?? 68.5;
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

  const totalDays = p.totalContractDays || 320;
  const daysElapsed = p.daysElapsed || 148;
  const timeElapsedPct = Math.round((daysElapsed / totalDays) * 1000) / 10;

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
          <div className="rounded-lg border border-portal-line/80 bg-white p-3 dark:bg-portal-surface">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-portal-muted">
              <MapPin className="h-3 w-3 text-primary-600" />
              <span>District & Basin</span>
            </div>
            <p className="mt-1 text-xs font-bold text-portal-ink">
              {p.districtName} / {p.subDivision || 'Baddegama Sub-Div'}
            </p>
            <p className="text-[10.5px] text-portal-subtext">{p.riverBasin}</p>
          </div>

          <div className="rounded-lg border border-portal-line/80 bg-white p-3 dark:bg-portal-surface">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-portal-muted">
              <Layers className="h-3 w-3 text-primary-600" />
              <span>Civil Contractor</span>
            </div>
            <p className="mt-1 text-xs font-bold text-portal-ink">{p.contractor}</p>
            <p className="font-mono text-[10px] text-portal-subtext">{p.contractorRegNo}</p>
          </div>

          <div className="rounded-lg border border-portal-line/80 bg-white p-3 dark:bg-portal-surface">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-portal-muted">
              <Users className="h-3 w-3 text-primary-600" />
              <span>Personnel Assigned</span>
            </div>
            <p className="mt-1 text-xs font-bold text-portal-ink">{p.engineer}</p>
            <p className="text-[10px] text-portal-subtext">{p.assignedTO}</p>
          </div>

          <div className="rounded-lg border border-portal-line/80 bg-white p-3 dark:bg-portal-surface">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-portal-muted">
              <Calendar className="h-3 w-3 text-primary-600" />
              <span>Schedule Window</span>
            </div>
            <p className="mt-1 text-xs font-bold text-portal-ink">
              {p.scheduleWindow || `${formatDate(p.startDate)} - ${formatDate(p.endDate)}`}
            </p>
            <p className="text-[10px] text-emerald-600 font-semibold">Rev 0 | Nil Cost Overrun</p>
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
                    <button
                      type="button"
                      onClick={() => setBoqModalOpen(true)}
                      className="inline-flex h-7 items-center gap-1 rounded-md bg-primary-600 px-2.5 text-[10.5px] font-bold text-white shadow-sm hover:bg-primary-700"
                    >
                      <Pencil className="h-3 w-3" /> Update Weights / Actuals
                    </button>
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
                      <td colSpan={2} className="px-3 py-3">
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
                    Contract Sum: {formatLkr(totalContractBudget)} | Advance Limit: {p.advanceLimitPercent ?? 20.0}% | Retention Held (5%): {formatLkr(retentionHeld)}
                  </p>
                </div>

                {canDataEntry && (
                  <button
                    type="button"
                    onClick={() => setIpcModalOpen(true)}
                    className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[10.5px] font-bold text-white shadow-sm hover:bg-emerald-700"
                  >
                    <Plus className="h-3 w-3" /> Record IPC Claim
                  </button>
                )}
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
                    </div>

                    <p className="mt-1 text-[10px] text-portal-muted">
                      Certified: {ipc.certifiedDate}
                    </p>

                    <p className="mt-2 font-heading text-base font-extrabold text-portal-ink">
                      {formatLkr(ipc.amount)}
                    </p>

                    <div className="mt-2 border-t border-portal-line/60 pt-2 text-[10px] text-portal-subtext">
                      {ipc.paidDate ? (
                        <p>
                          Paid on: {ipc.paidDate} <span className="font-mono">{ipc.voucherNumber}</span>
                        </p>
                      ) : (
                        <p className="text-amber-700 dark:text-amber-300 font-medium">
                          Verified: {ipc.verifiedBy || 'TO Awaiting Director Sign'}
                        </p>
                      )}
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
                  {/* Paid segment */}
                  <div
                    className="h-full bg-emerald-600"
                    style={{ width: `${Math.min(100, (paidIPCAmount / totalContractBudget) * 100)}%` }}
                    title={`Paid: ${formatLkr(paidIPCAmount)}`}
                  />
                  {/* Advance segment */}
                  <div
                    className="h-full bg-teal-500"
                    style={{ width: `${Math.min(100, ((advancePaid - advanceRecovered) / totalContractBudget) * 100)}%` }}
                    title={`Advance: ${formatLkr(advancePaid - advanceRecovered)}`}
                  />
                  {/* Under review segment */}
                  <div
                    className="h-full bg-indigo-400"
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
                      <span className="font-mono text-[10px] text-portal-muted">{order.date}</span>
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
          <h2 className="font-heading text-lg font-bold text-portal-ink">
            Comprehensive Financial Ledger & Payment Audits
          </h2>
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
                    <td className="p-3 font-mono">{ipc.voucherNumber || 'Under Review'}</td>
                    <td className="p-3 text-portal-subtext">{ipc.verifiedBy}</td>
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

      {/* 3. IPC RECORD MODAL */}
      {ipcModalOpen && (
        <IPCRecordModal
          project={p}
          onClose={() => setIpcModalOpen(false)}
          onSuccess={(updated) => {
            setHubProject(updated);
            setIpcModalOpen(false);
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

// ---------------- Helper Component 2: BOQ Update Modal ----------------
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
  const [items, setItems] = useState<BOQComponent[]>(boqComponents);
  const [saving, setSaving] = useState(false);

  // Dynamic formula preview
  const liveTotal = useMemo(() => {
    return items.reduce((acc, b) => acc + ((b.weight || 0) * (b.actualProgress || 0)) / 100, 0);
  }, [items]);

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
      toast.success(`BOQ Updated! Calculated Physical Progress: ${liveTotal.toFixed(1)}%`);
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
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
        <div className="flex items-center justify-between border-b border-portal-line pb-3">
          <div>
            <h3 className="font-heading text-base font-bold text-portal-ink">
              Update BOQ Progress & Weights
            </h3>
            <p className="text-xs text-portal-subtext">Formula: P = Σ (Wi × Ci)</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
          <div className="space-y-3">
            {items.map((item, idx) => (
              <div key={item.id} className="rounded-xl border border-portal-line bg-portal-canvas/50 p-3.5 space-y-2">
                <div className="flex justify-between font-bold text-portal-ink">
                  <span>{item.name}</span>
                  <span className="font-mono text-primary-600">
                    Weighted: {(((item.weight || 0) * (item.actualProgress || 0)) / 100).toFixed(2)}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-portal-muted">Weight (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={item.weight}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        const copy = [...items];
                        copy[idx] = { ...copy[idx], weight: val };
                        setItems(copy);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-portal-line bg-white px-2 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-portal-muted">Actual Completion (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      max="100"
                      value={item.actualProgress}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        const copy = [...items];
                        copy[idx] = { ...copy[idx], actualProgress: val };
                        setItems(copy);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-portal-line bg-white px-2 font-mono font-bold text-primary-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-portal-muted">Quality / Inspection Notes</label>
                  <input
                    type="text"
                    value={item.notes}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...copy[idx], notes: e.target.value };
                      setItems(copy);
                    }}
                    className="mt-1 h-8 w-full rounded-lg border border-portal-line bg-white px-2 text-[11px]"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Dynamic Sum Preview */}
          <div className="rounded-xl bg-primary-50 p-3.5 text-primary-900 dark:bg-primary-950 dark:text-primary-200 flex items-center justify-between font-bold">
            <span>Calculated Physical Progress:</span>
            <span className="font-mono text-lg">{liveTotal.toFixed(1)}%</span>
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
              {saving ? 'Recalculating...' : 'Apply & Recalculate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------- Helper Component 3: IPC Record Modal ----------------
function IPCRecordModal({
  project,
  onClose,
  onSuccess,
}: {
  project: HubProject;
  onClose: () => void;
  onSuccess: (p: HubProject) => void;
}) {
  const [num, setNum] = useState(`IPC #${((project.ipcs || []).length + 1).toString().padStart(2, '0')} (Interim)`);
  const [amount, setAmount] = useState(18500000);
  const [status, setStatus] = useState<'PAID' | 'UNDER DE REVIEW'>('PAID');
  const [voucher, setVoucher] = useState('#GAL-912');
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/hub-projects/${project.id}/ipc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipcNumber: num,
          amount,
          status,
          voucherNumber: voucher,
          paidDate: status === 'PAID' ? new Date().toLocaleDateString('en-GB') : undefined,
        }),
      });

      if (!res.ok) throw new Error('Failed to record IPC');
      const data = await res.json();
      toast.success('IPC Certificate logged!');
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
            Record IPC Interim Payment Certificate
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-portal-muted hover:bg-portal-input">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
          <div>
            <label className="font-bold uppercase text-portal-muted">IPC Bill Number / Title</label>
            <input
              type="text"
              value={num}
              onChange={(e) => setNum(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold"
              required
            />
          </div>

          <div>
            <label className="font-bold uppercase text-portal-muted">Certified Amount (LKR)</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold"
              required
            />
            <p className="mt-0.5 text-[10px] text-portal-muted">{formatLkr(amount)}</p>
          </div>

          <div>
            <label className="font-bold uppercase text-portal-muted">Payment Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'PAID' | 'UNDER DE REVIEW')}
              className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-bold"
            >
              <option value="PAID">PAID</option>
              <option value="UNDER DE REVIEW">UNDER DE REVIEW</option>
            </select>
          </div>

          {status === 'PAID' && (
            <div>
              <label className="font-bold uppercase text-portal-muted">Payment Voucher Reference</label>
              <input
                type="text"
                value={voucher}
                onChange={(e) => setVoucher(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono font-bold"
                placeholder="#GAL-912"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-portal-line pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-portal-line px-4 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl bg-emerald-600 px-5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? 'Logging...' : 'Record IPC Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
