'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  Filter,
  FolderKanban,
  HardHat,
  LayoutGrid,
  List,
  MapPin,
  Pencil,
  PencilLine,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { updateDistrictCover } from '@/lib/monitoring/actions';
import { formatLkr, formatNumber, formatDate } from '@/lib/monitoring/format';
import { STATUS_META, type District, type ProjectStatus } from '@/lib/monitoring/types';
import type { SessionUser } from '@/lib/auth/types';
import { isAdminRole } from '@/lib/auth/roles';
import type { YearCard, HubProject } from '@/lib/data/district-hub-store';
import { cn } from '@/lib/utils';

const DEFAULT_PRESET_IMAGES = [
  { label: 'Galle Thumb', url: '/districts/galle-thumb.webp' },
  { label: 'Matara Thumb', url: '/districts/matara-thumb.webp' },
  { label: 'Hambantota Thumb', url: '/districts/hambantota-thumb.webp' },
];

export function DistrictPageClient({
  district,
  user,
  basePath,
}: {
  district: District;
  user: SessionUser;
  basePath: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialYearParam = searchParams.get('year');

  // PD, Admin, and TO have management permissions for year cards, schemes, and data
  const canManage = isAdminRole(user.role) || user.role === 'technical_officer';
  const isTO = user.role === 'technical_officer';

  // Year cards state
  const [yearCards, setYearCards] = useState<YearCard[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(
    initialYearParam ? Number(initialYearParam) : null
  );
  const [yearsLoading, setYearsLoading] = useState(true);

  // Projects state
  const [projects, setProjects] = useState<HubProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [view, setView] = useState<'grid' | 'table'>('grid');

  // Modals state
  const [addYearOpen, setAddYearOpen] = useState(false);
  const [editYearCard, setEditYearCard] = useState<YearCard | null>(null);
  const [deleteYearCardId, setDeleteYearCardId] = useState<string | null>(null);

  const [addProjectOpen, setAddProjectOpen] = useState(false);
  const [editProject, setEditProject] = useState<HubProject | null>(null);
  const [deleteProjectId, setDeleteProjectId] = useState<string | null>(null);

  const [dataEntryProject, setDataEntryProject] = useState<HubProject | null>(null);
  const [dataEntryPhysical, setDataEntryPhysical] = useState(0);
  const [dataEntryFinancial, setDataEntryFinancial] = useState(0);
  const [dataEntryStatus, setDataEntryStatus] = useState('on_track');
  const [dataEntryRemarks, setDataEntryRemarks] = useState('');
  const [savingDataEntry, setSavingDataEntry] = useState(false);

  const [coverOpen, setCoverOpen] = useState(false);

  // New year form state
  const currentYear = new Date().getFullYear();
  const [newYearNum, setNewYearNum] = useState<number>(currentYear + 1);
  const [newYearTitle, setNewYearTitle] = useState('');
  const [newYearDesc, setNewYearDesc] = useState('');
  const [newYearImage, setNewYearImage] = useState('');
  const [newYearBudget, setNewYearBudget] = useState('Rs. 250.0M');
  const [newYearSchemesCount, setNewYearSchemesCount] = useState(15);
  const [savingYear, setSavingYear] = useState(false);

  // Year Card Thumbnail Upload state with real-time progress
  const [uploadingYearImg, setUploadingYearImg] = useState(false);
  const [yearImgProgress, setYearImgProgress] = useState(0);
  const addYearFileRef = useRef<HTMLInputElement | null>(null);
  const editYearFileRef = useRef<HTMLInputElement | null>(null);

  async function handleYearCardUpload(file: File, mode: 'add' | 'edit') {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (JPG, PNG, WebP)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image size must be less than 10MB');
      return;
    }

    setUploadingYearImg(true);
    setYearImgProgress(20);

    const formData = new FormData();
    formData.append('file', file);
    if (mode === 'edit' && editYearCard) {
      formData.append('yearCardId', editYearCard.id);
    }

    const timer = setInterval(() => {
      setYearImgProgress((p) => (p >= 85 ? p : p + 25));
    }, 150);

    try {
      const res = await fetch('/api/district-cards/upload', {
        method: 'POST',
        body: formData,
      });
      clearInterval(timer);
      setYearImgProgress(100);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Upload failed');
      }

      const data = await res.json();
      if (mode === 'add') {
        setNewYearImage(data.url);
      } else if (editYearCard) {
        setEditYearCard((prev) => (prev ? { ...prev, coverImageUrl: data.url } : null));
      }
      toast.success('Thumbnail image uploaded successfully!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error uploading image';
      toast.error(msg);
    } finally {
      setTimeout(() => {
        setUploadingYearImg(false);
        setYearImgProgress(0);
      }, 500);
    }
  }

  // Scheme Photo upload state
  const [uploadingProjImg, setUploadingProjImg] = useState(false);
  const [projImgProgress, setProjImgProgress] = useState(0);
  const editProjFileRef = useRef<HTMLInputElement | null>(null);

  async function handleProjectPhotoUpload(file: File) {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (JPG, PNG, WebP)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image size must be less than 10MB');
      return;
    }

    setUploadingProjImg(true);
    setProjImgProgress(20);

    const formData = new FormData();
    formData.append('file', file);

    const timer = setInterval(() => {
      setProjImgProgress((p) => (p >= 85 ? p : p + 25));
    }, 150);

    try {
      const res = await fetch('/api/district-cards/upload', {
        method: 'POST',
        body: formData,
      });
      clearInterval(timer);
      setProjImgProgress(100);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Upload failed');
      }

      const data = await res.json();
      if (editProject) {
        setEditProject({ ...editProject, coverPhotoUrl: data.url });
      }
      toast.success('Scheme banner photo uploaded!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error uploading image';
      toast.error(msg);
    } finally {
      setTimeout(() => {
        setUploadingProjImg(false);
        setProjImgProgress(0);
      }, 500);
    }
  }
  const [newProjName, setNewProjName] = useState('');
  const [newProjCode, setNewProjCode] = useState('');
  const [newProjContractor, setNewProjContractor] = useState('');
  const [newProjEngineer, setNewProjEngineer] = useState(
    district.deoName || 'Divisional Engineer'
  );
  const [newProjType, setNewProjType] = useState('Irrigation');
  const [newProjBudget, setNewProjBudget] = useState(120000000);
  const [newProjStatus, setNewProjStatus] = useState<HubProject['status']>('monitoring');
  const [newProjStart, setNewProjStart] = useState('');
  const [newProjEnd, setNewProjEnd] = useState('');
  const [savingProj, setSavingProj] = useState(false);

  // Auto-fill default title and text when year number changes
  useEffect(() => {
    setNewYearTitle(`${newYearNum} Annual Development Programme`);
    setNewYearDesc(
      `Capital Works, Drainage Infrastructure & Irrigation Rehabilitation Programme - ${newYearNum} (${district.name} District)`
    );
    const defaultImg =
      district.slug === 'galle'
        ? '/districts/galle-thumb.webp'
        : district.slug === 'matara'
        ? '/districts/matara-thumb.webp'
        : '/districts/hambantota-thumb.webp';
    setNewYearImage(defaultImg);
  }, [newYearNum, district.name, district.slug]);

  // Load Year Cards
  const loadYearCards = useCallback(async () => {
    setYearsLoading(true);
    try {
      const res = await fetch(`/api/year-cards?district=${district.slug}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setYearCards(data.cards || []);
      }
    } catch (err) {
      console.error('Failed to load year cards:', err);
    } finally {
      setYearsLoading(false);
    }
  }, [district.slug]);

  // Load Projects
  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    try {
      const params = new URLSearchParams({ district: district.slug });
      if (selectedYear) params.set('year', String(selectedYear));
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (query.trim()) params.set('q', query.trim());

      const res = await fetch(`/api/hub-projects?${params.toString()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setProjectsLoading(false);
    }
  }, [district.slug, selectedYear, statusFilter, query]);

  useEffect(() => {
    void loadYearCards();
  }, [loadYearCards]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  // Handle adding new year card (Admin / PD)
  async function handleAddYearCard(e: React.FormEvent) {
    e.preventDefault();
    setSavingYear(true);
    try {
      const res = await fetch('/api/year-cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          districtSlug: district.slug,
          year: newYearNum,
          title: newYearTitle,
          description: newYearDesc,
          coverImageUrl: newYearImage,
          allocatedBudget: newYearBudget,
          schemesCount: newYearSchemesCount,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to create year card');
      }

      toast.success(`Year card ${newYearNum} created successfully`);
      setAddYearOpen(false);
      void loadYearCards();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error creating year card';
      toast.error(msg);
    } finally {
      setSavingYear(false);
    }
  }

  // Handle editing year card (Admin / PD)
  async function handleUpdateYearCard(e: React.FormEvent) {
    e.preventDefault();
    if (!editYearCard) return;

    setSavingYear(true);
    try {
      const res = await fetch('/api/year-cards', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editYearCard.id,
          updates: editYearCard,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update year card');
      }

      toast.success(`Year card ${editYearCard.year} updated`);
      setEditYearCard(null);
      void loadYearCards();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating year card';
      toast.error(msg);
    } finally {
      setSavingYear(false);
    }
  }

  // Handle deleting year card (Admin / PD)
  async function handleDeleteYearCard() {
    if (!deleteYearCardId) return;
    try {
      const res = await fetch(`/api/year-cards?id=${deleteYearCardId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete year card');
      toast.success('Year card deleted');
      setDeleteYearCardId(null);
      void loadYearCards();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error deleting year card';
      toast.error(msg);
    }
  }

  // Handle adding new project (Admin / PD)
  async function handleAddProject(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedYear) {
      toast.error('Please select a Year first');
      return;
    }

    setSavingProj(true);
    try {
      const autoCode =
        newProjCode.trim() ||
        `${district.slug.slice(0, 3).toUpperCase()}/${String(selectedYear).slice(2)}-${String(
          projects.length + 1
        ).padStart(3, '0')}`;

      const res = await fetch('/api/hub-projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: autoCode,
          name: newProjName,
          districtSlug: district.slug,
          year: selectedYear,
          contractor: newProjContractor,
          engineer: newProjEngineer,
          projectType: newProjType,
          budgetAllocated: newProjBudget,
          startDate: newProjStart || `${selectedYear}-01-15`,
          endDate: newProjEnd || `${selectedYear}-12-31`,
          status: newProjStatus,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to add project');
      }

      toast.success(`Scheme ${autoCode} registered successfully`);
      setAddProjectOpen(false);
      setNewProjName('');
      setNewProjCode('');
      setNewProjContractor('');
      void loadProjects();
      void loadYearCards();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error registering project';
      toast.error(msg);
    } finally {
      setSavingProj(false);
    }
  }

  // Handle editing project (Admin / PD)
  async function handleUpdateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!editProject) return;

    setSavingProj(true);
    try {
      const res = await fetch('/api/hub-projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editProject.id,
          updates: editProject,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update project');
      }

      toast.success(`Scheme ${editProject.code} updated`);
      setEditProject(null);
      void loadProjects();
      void loadYearCards();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating project';
      toast.error(msg);
    } finally {
      setSavingProj(false);
    }
  }

  // Handle deleting project (Admin / PD)
  async function handleDeleteProject() {
    if (!deleteProjectId) return;
    try {
      const res = await fetch(`/api/hub-projects?id=${deleteProjectId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete project');
      toast.success('Project deleted');
      setDeleteProjectId(null);
      void loadProjects();
      void loadYearCards();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error deleting project';
      toast.error(msg);
    }
  }

  // Handle Data Entry submission (TO / Admin / PD)
  async function handleDataEntrySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dataEntryProject) return;

    setSavingDataEntry(true);
    try {
      const res = await fetch(`/api/hub-projects/${dataEntryProject.id}/data-entry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          physicalProgress: dataEntryPhysical,
          financialProgress: dataEntryFinancial,
          status: dataEntryStatus,
          remarks: dataEntryRemarks,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to record progress data entry');
      }

      toast.success(
        `Field data entry recorded for ${dataEntryProject.code} (${dataEntryPhysical}% physical progress)`
      );
      setDataEntryProject(null);
      setDataEntryRemarks('');
      void loadProjects();
      void loadYearCards();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Data entry failed';
      toast.error(msg);
    } finally {
      setSavingDataEntry(false);
    }
  }

  function openDataEntryModal(p: HubProject) {
    setDataEntryProject(p);
    setDataEntryPhysical(p.physicalProgress);
    setDataEntryFinancial(p.financialProgress);
    setDataEntryStatus(p.status);
    setDataEntryRemarks(p.remarks || '');
  }

  const projectTypes = useMemo(() => {
    const set = new Set(projects.map((p) => p.projectType).filter(Boolean));
    return Array.from(set) as string[];
  }, [projects]);

  return (
    <div className="space-y-6">
      {/* Navigation Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-portal-muted">
        <Link href={`${basePath}/dashboard`} className="hover:text-primary-600">
          Pages
        </Link>
        <span>/</span>
        <Link href={`${basePath}/dashboard`} className="hover:text-primary-600">
          Overview
        </Link>
        <span>/</span>
        <span className="text-portal-ink">{district.name} District</span>
        {selectedYear && (
          <>
            <span>/</span>
            <span className="font-bold text-primary-600">{selectedYear} Programme</span>
          </>
        )}
        <Link
          href={`${basePath}/dashboard`}
          className="ml-auto inline-flex items-center gap-1 font-bold text-primary-600 hover:underline"
        >
          <ArrowLeft className="h-3 w-3" /> Back to Overview
        </Link>
      </nav>

      {/* District Header with cover photo */}
      <section className="card-modern overflow-hidden">
        <div className="relative h-44 sm:h-56">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={district.coverImageUrl || '/districts/galle-thumb.webp'}
            alt={`${district.name} district`}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 flex flex-wrap items-end justify-between gap-3 p-5 text-white">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">
                  {district.name} District Office
                </h1>
                <span className="rounded-full bg-primary-500/80 px-2.5 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-sm">
                  Created by PD
                </span>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-[11.5px] font-semibold text-white/90">
                {district.deoName && <span>DEO · {district.deoName}</span>}
                {district.deoPhone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3 w-3" />
                    {district.deoPhone}
                  </span>
                )}
                <span className="rounded bg-white/20 px-2 py-0.5 text-[10px] font-mono">
                  {yearCards.length} Year Programmes Registered
                </span>
              </p>
            </div>

            {canManage && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCoverOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/20 px-3.5 text-[11px] font-bold text-white backdrop-blur transition-colors hover:bg-white/30"
                >
                  <Camera className="h-3.5 w-3.5" /> Change cover photo
                </button>
              </div>
            )}
          </div>
        </div>

        {/* District Summary Pills */}
        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
          <div className="rounded-xl border border-portal-line bg-portal-canvas/60 px-3.5 py-2.5">
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-portal-muted">
              Annual Programmes
            </p>
            <p className="mt-0.5 font-heading text-base font-bold text-portal-ink">
              {yearCards.length} Year Registers
            </p>
          </div>
          <div className="rounded-xl border border-portal-line bg-portal-canvas/60 px-3.5 py-2.5">
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-portal-muted">
              Total Schemes
            </p>
            <p className="mt-0.5 font-heading text-base font-bold text-portal-ink">
              {projects.length} Schemes
            </p>
          </div>
          <div className="rounded-xl border border-portal-line bg-portal-canvas/60 px-3.5 py-2.5">
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-portal-muted">
              Active Works
            </p>
            <p className="mt-0.5 font-heading text-base font-bold text-emerald-600 dark:text-emerald-400">
              {projects.filter((p) => p.status !== 'completed').length} Active
            </p>
          </div>
          <div className="rounded-xl border border-portal-line bg-portal-canvas/60 px-3.5 py-2.5">
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-portal-muted">
              Field Status
            </p>
            <p className="mt-0.5 font-heading text-base font-bold text-primary-600 dark:text-primary-400">
              Operational
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- SECTION 1: YEAR CARDS (2024, 2025, ...) ---------------- */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-lg font-bold text-portal-ink sm:text-xl">
                Annual Work Programmes &amp; Year Registers
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {district.name} District
              </span>
            </div>
            <p className="mt-0.5 text-xs text-portal-subtext">
              Select any year card to inspect schemes, manage projects, or record field data entry.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {selectedYear && (
              <button
                type="button"
                onClick={() => setSelectedYear(null)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-portal-line bg-white px-3.5 text-xs font-bold text-portal-ink hover:bg-portal-input dark:bg-portal-surface"
              >
                Show All Years
              </button>
            )}

            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setNewYearNum(currentYear + 1);
                  setAddYearOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-primary-700"
              >
                <Plus className="h-4 w-4" /> Add Year Card
              </button>
            )}
          </div>
        </div>

        {/* Year Cards Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {yearCards.map((yc) => {
            const isSelected = selectedYear === yc.year;
            return (
              <div
                key={yc.id}
                onClick={() => setSelectedYear(yc.year)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSelectedYear(yc.year);
                }}
                className={cn(
                  'group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 cursor-pointer dark:bg-portal-surface',
                  isSelected
                    ? 'border-primary-500 ring-2 ring-primary-500/30 shadow-md -translate-y-0.5'
                    : 'border-portal-line hover:border-primary-300 hover:shadow hover:-translate-y-0.5'
                )}
              >
                <div>
                  {/* Year badge & action buttons */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-10 w-12 items-center justify-center rounded-xl bg-primary-600 font-mono text-sm font-black text-white shadow-sm">
                        {yc.year}
                      </span>
                      <div>
                        <span className="inline-block rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9.5px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {yc.schemesCount} Schemes
                        </span>
                        <p className="text-[9px] text-portal-muted">
                          Created by {yc.createdBy || 'PD'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditYearCard({ ...yc });
                            }}
                            title="Edit year card"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-primary-50 hover:text-primary-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteYearCardId(yc.id);
                            }}
                            title="Delete year card"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-danger-600 hover:bg-danger-50 dark:border-slate-700 dark:bg-slate-800"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Title & Description */}
                  <div className="mt-3">
                    <h3 className="font-heading text-sm font-bold text-portal-ink leading-snug group-hover:text-primary-600">
                      {yc.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[11px] text-portal-subtext leading-relaxed">
                      {yc.description}
                    </p>
                  </div>

                  {/* Picture Banner */}
                  <div className="relative mt-3 h-24 w-full overflow-hidden rounded-xl border border-portal-line bg-slate-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={yc.coverImageUrl || '/districts/galle-thumb.webp'}
                      alt={yc.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-bold text-white">
                      <span>Capital: {yc.allocatedBudget}</span>
                      <span className="rounded bg-black/60 px-2 py-0.5 font-mono">
                        {yc.physicalProgress}% Actual
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[10.5px] font-bold">
                      <span className="text-portal-muted">Physical Progress</span>
                      <span className="font-mono text-portal-ink">{yc.physicalProgress}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-portal-input">
                      <div
                        className={cn(
                          'h-full transition-all duration-300',
                          yc.physicalProgress >= 70
                            ? 'bg-[#006666]'
                            : yc.physicalProgress >= 50
                            ? 'bg-[#0B2545]'
                            : 'bg-primary-500'
                        )}
                        style={{ width: `${Math.min(100, Math.max(0, yc.physicalProgress))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom link button */}
                <div className="mt-4 pt-2 border-t border-portal-line/60">
                  <div
                    className={cn(
                      'flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition-colors',
                      isSelected
                        ? 'bg-primary-600 text-white'
                        : 'bg-portal-canvas text-portal-ink hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-950/40 dark:hover:text-primary-300'
                    )}
                  >
                    <span>
                      {isSelected ? `Viewing ${yc.year} Register` : `Enter ${yc.year} Register`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------------- SECTION 2: PROJECTS REGISTER FOR SELECTED YEAR ---------------- */}
      <section className="space-y-4">
        <div className="card-modern p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-portal-line pb-4">
            <div>
              <div className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-primary-600" />
                <h2 className="font-heading text-lg font-bold text-portal-ink sm:text-xl">
                  {selectedYear
                    ? `${selectedYear} Work Programme · Scheme Register`
                    : `All Registered Schemes · ${district.name} District`}
                </h2>
                {selectedYear && (
                  <span className="rounded-full bg-primary-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-primary-800 dark:bg-primary-950/60 dark:text-primary-300">
                    Year {selectedYear}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-portal-subtext">
                {isTO
                  ? 'Technical Officer View: Click any scheme to inspect details or click "Data Entry" to log field progress.'
                  : 'Manage, edit or register schemes under this year programme. Technical Officers can enter physical & financial progress.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedYear && yearCards.length > 0) {
                      setSelectedYear(yearCards[0].year);
                    }
                    setAddProjectOpen(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-primary-700"
                >
                  <Plus className="h-4 w-4" /> Register New Scheme
                </button>
              )}
            </div>
          </div>

          {/* Filters Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-portal-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search scheme name, code, or contractor..."
                className="h-9 w-full rounded-xl border border-portal-line bg-portal-input pl-9 pr-3 text-xs font-medium text-portal-ink outline-none focus:border-primary-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-semibold text-portal-ink"
            >
              <option value="all">All Statuses</option>
              <option value="on_track">On Track</option>
              <option value="monitoring">Monitoring</option>
              <option value="near_completion">Near Completion</option>
              <option value="delayed">Delayed</option>
              <option value="on_hold">On Hold</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-semibold text-portal-ink"
            >
              <option value="all">All Types</option>
              {projectTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <div className="flex rounded-xl border border-portal-line p-0.5">
              {(['grid', 'table'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                    view === v
                      ? 'bg-primary-600 text-white'
                      : 'text-portal-subtext hover:bg-portal-input'
                  )}
                >
                  {v === 'grid' ? <LayoutGrid className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Projects View: Grid or Table */}
        {projectsLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-2xl border border-portal-line bg-portal-input"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="card-modern flex flex-col items-center justify-center gap-3 p-12 text-center">
            <FolderKanban className="h-10 w-10 text-portal-muted" />
            <h3 className="font-heading text-base font-bold text-portal-ink">
              No schemes found for this selection
            </h3>
            <p className="max-w-md text-xs text-portal-subtext">
              {selectedYear
                ? `No projects registered under ${selectedYear} yet. Click "Register New Scheme" above to add one.`
                : 'Try adjusting your search query or filters.'}
            </p>
            {canManage && selectedYear && (
              <button
                type="button"
                onClick={() => setAddProjectOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-primary-700"
              >
                <Plus className="h-4 w-4" /> Register Scheme in {selectedYear}
              </button>
            )}
          </div>
        ) : view === 'grid' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((proj) => (
              <article
                key={proj.id}
                className="card-modern group flex flex-col justify-between overflow-hidden transition-all duration-200 hover:shadow-lift hover:-translate-y-0.5 hover:ring-2 hover:ring-primary-500/40"
              >
                <Link
                  href={`${basePath}/overview/projects/${proj.id}`}
                  className="block cursor-pointer flex-1"
                  title="Click to view full Engineering Dossier & Scheme Details"
                >
                  <div className="relative aspect-[16/8] w-full overflow-hidden bg-portal-input">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={proj.coverPhotoUrl || '/districts/galle-thumb.webp'}
                      alt={proj.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                    <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 font-mono text-[9px] font-bold text-white backdrop-blur">
                      {proj.code} · {proj.year}
                    </span>
                    <span className="absolute right-3 top-3">
                      <Badge
                        tone={
                          proj.status === 'delayed'
                            ? 'danger'
                            : proj.status === 'near_completion'
                            ? 'primary'
                            : proj.status === 'on_track'
                            ? 'success'
                            : 'info'
                        }
                        dot={false}
                      >
                        {STATUS_META[proj.status as ProjectStatus]?.label || proj.status}
                      </Badge>
                    </span>
                  </div>

                  <div className="p-4">
                    <h3 className="font-heading text-[13px] font-bold leading-snug text-portal-ink group-hover:text-primary-600 transition-colors line-clamp-2">
                      {proj.name}
                    </h3>
                    <p className="mt-1 text-[11px] text-portal-subtext">
                      {proj.contractor || 'Contractor TBD'} · {formatLkr(proj.budgetAllocated)}
                    </p>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[10.5px] font-bold">
                        <span className="text-portal-muted">Physical Progress</span>
                        <span className="font-mono text-portal-ink">
                          {proj.physicalProgress}%
                        </span>
                      </div>
                      <ProgressBar
                        value={proj.physicalProgress}
                        className="mt-1.5"
                        label="Progress"
                      />
                    </div>

                    {proj.remarks && (
                      <p className="mt-2.5 line-clamp-2 rounded bg-portal-canvas p-2 text-[10.5px] font-medium text-portal-subtext italic">
                        &ldquo;{proj.remarks}&rdquo;
                      </p>
                    )}
                  </div>
                </Link>

                {/* Card Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-portal-line p-3 bg-portal-canvas/40">
                  <Link
                    href={`${basePath}/overview/projects/${proj.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-portal-line bg-white px-3 text-[11px] font-bold text-portal-ink shadow-sm hover:bg-portal-input dark:bg-portal-surface"
                  >
                    <span>View Dossier & Progress</span>
                    <ArrowRight className="h-3 w-3 text-primary-600" />
                  </Link>

                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditProject({ ...proj });
                        }}
                        title="Edit Scheme & Banner Photo"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100 hover:text-primary-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteProjectId(proj.id);
                        }}
                        title="Delete Scheme"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-danger-600 shadow-sm hover:bg-danger-50 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card-modern overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="border-b border-portal-line bg-portal-canvas/50">
                <tr>
                  {['Scheme / Project', 'Year', 'Contractor', 'Budget', 'Progress', 'Status', 'Actions'].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-portal-muted"
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-portal-line/70">
                {projects.map((proj) => (
                  <tr
                    key={proj.id}
                    className="transition-colors hover:bg-portal-canvas/40"
                  >
                    <td className="px-4 py-3.5">
                      <Link
                        href={`${basePath}/overview/projects/${proj.id}`}
                        className="text-[12px] font-bold text-portal-ink leading-snug hover:text-primary-600 transition-colors block"
                      >
                        {proj.name}
                      </Link>
                      <p className="font-mono text-[9.5px] font-bold uppercase text-portal-muted">
                        {proj.code} · {proj.projectType}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-portal-ink">
                      {proj.year}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-portal-subtext">
                      {proj.contractor || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-portal-ink">
                      {formatLkr(proj.budgetAllocated)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-portal-input">
                          <div
                            className="h-full bg-primary-500"
                            style={{ width: `${proj.physicalProgress}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-bold">
                          {proj.physicalProgress}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={
                          proj.status === 'delayed'
                            ? 'danger'
                            : proj.status === 'near_completion'
                            ? 'primary'
                            : proj.status === 'on_track'
                            ? 'success'
                            : 'info'
                        }
                        dot={false}
                      >
                        {STATUS_META[proj.status as ProjectStatus]?.label || proj.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`${basePath}/overview/projects/${proj.id}`}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-portal-line bg-white px-2.5 text-[10.5px] font-bold text-portal-ink hover:bg-portal-input dark:bg-portal-surface"
                        >
                          <span>View Dossier</span>
                          <ArrowRight className="h-3 w-3 text-primary-600" />
                        </Link>

                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditProject({ ...proj })}
                              className="flex h-7 w-7 items-center justify-center rounded border border-portal-line text-slate-600 hover:bg-portal-input"
                              title="Edit"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteProjectId(proj.id)}
                              className="flex h-7 w-7 items-center justify-center rounded border border-portal-line text-danger-600 hover:bg-danger-50"
                              title="Delete"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------------- MODAL 1: ADD YEAR CARD (Admin / PD) ---------------- */}
      {addYearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
            <div className="flex items-center justify-between border-b border-portal-line pb-4">
              <div>
                <h3 className="font-heading text-lg font-bold text-portal-ink">
                  Add Year Card · {district.name} District
                </h3>
                <p className="mt-0.5 text-xs text-portal-subtext">
                  New Annual Work Programme &amp; Scheme Register card
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddYearOpen(false)}
                className="rounded-lg p-1 text-portal-muted hover:bg-portal-input"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddYearCard} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Year (e.g. 2025, 2026, 2027)
                  </label>
                  <input
                    type="number"
                    min="2020"
                    max="2035"
                    value={newYearNum}
                    onChange={(e) => setNewYearNum(parseInt(e.target.value) || currentYear)}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Allocated Budget Target
                  </label>
                  <input
                    type="text"
                    value={newYearBudget}
                    onChange={(e) => setNewYearBudget(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                    placeholder="e.g. Rs. 240.0M"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                  Year Card Title (Auto-generated)
                </label>
                <input
                  type="text"
                  value={newYearTitle}
                  onChange={(e) => setNewYearTitle(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                  Description Text (Auto-generated)
                </label>
                <textarea
                  rows={2}
                  value={newYearDesc}
                  onChange={(e) => setNewYearDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-portal-line bg-portal-input p-3 text-xs font-medium text-portal-ink outline-none focus:border-primary-500"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Thumbnail Photo Upload / Banner
                  </label>
                  {newYearImage && (
                    <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      Photo Selected ✓
                    </span>
                  )}
                </div>

                {/* Upload & Drop area */}
                <div
                  onClick={() => addYearFileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleYearCardUpload(file, 'add');
                  }}
                  className="mt-1.5 flex aspect-[16/7] w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary-300 bg-portal-canvas/50 p-2.5 text-center transition-all hover:border-primary-500 hover:bg-primary-50/40 dark:border-portal-line dark:hover:bg-primary-950/20"
                >
                  {newYearImage ? (
                    <div className="relative h-full w-full overflow-hidden rounded-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={newYearImage}
                        alt="Thumbnail preview"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity hover:opacity-100">
                        <span className="rounded-lg bg-black/80 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
                          Click or drop to replace photo
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-portal-muted">
                      <UploadCloud className="h-7 w-7 text-primary-600" />
                      <p className="text-xs font-bold text-portal-ink">
                        Click to upload year thumbnail or drag & drop
                      </p>
                      <p className="text-[10.5px] text-portal-muted">
                        JPG, PNG, WebP up to 10MB
                      </p>
                    </div>
                  )}
                </div>

                <input
                  ref={addYearFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleYearCardUpload(f, 'add');
                  }}
                />

                {/* Upload progress indicator */}
                {uploadingYearImg && (
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-primary-600">
                      <span className="flex items-center gap-1">
                        <Camera className="h-3.5 w-3.5 animate-pulse" />
                        Uploading thumbnail...
                      </span>
                      <span className="font-mono">{yearImgProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full bg-primary-600 transition-all duration-200"
                        style={{ width: `${yearImgProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Direct URL input option */}
                <div className="mt-2.5">
                  <input
                    type="text"
                    value={newYearImage}
                    onChange={(e) => setNewYearImage(e.target.value)}
                    className="h-8 w-full rounded-lg border border-portal-line bg-portal-input px-3 font-mono text-[11px] text-portal-ink outline-none focus:border-primary-500"
                    placeholder="Or enter image URL (/districts/galle-thumb.webp)"
                  />
                </div>

                {/* Presets */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-portal-muted">Presets:</span>
                  {DEFAULT_PRESET_IMAGES.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => setNewYearImage(p.url)}
                      className={cn(
                        'rounded border px-2 py-0.5 text-[10px] font-bold transition-colors',
                        newYearImage === p.url
                          ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300'
                          : 'border-portal-line bg-portal-canvas text-portal-ink hover:bg-portal-input'
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-portal-line pt-4">
                <button
                  type="button"
                  onClick={() => setAddYearOpen(false)}
                  className="h-9 rounded-xl border border-portal-line bg-white px-4 text-xs font-bold text-portal-ink hover:bg-portal-input dark:bg-portal-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingYear}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
                >
                  {savingYear ? 'Creating...' : 'Create Year Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- MODAL 2: EDIT YEAR CARD (Admin / PD) ---------------- */}
      {editYearCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
            <div className="flex items-center justify-between border-b border-portal-line pb-4">
              <h3 className="font-heading text-lg font-bold text-portal-ink">
                Edit {editYearCard.year} Year Card
              </h3>
              <button
                type="button"
                onClick={() => setEditYearCard(null)}
                className="rounded-lg p-1 text-portal-muted hover:bg-portal-input"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateYearCard} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Title
                  </label>
                  <input
                    type="text"
                    value={editYearCard.title}
                    onChange={(e) =>
                      setEditYearCard({ ...editYearCard, title: e.target.value })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Allocated Budget
                  </label>
                  <input
                    type="text"
                    value={editYearCard.allocatedBudget}
                    onChange={(e) =>
                      setEditYearCard({ ...editYearCard, allocatedBudget: e.target.value })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                  Description Text
                </label>
                <textarea
                  rows={3}
                  value={editYearCard.description}
                  onChange={(e) =>
                    setEditYearCard({ ...editYearCard, description: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-portal-line bg-portal-input p-3 text-xs font-medium text-portal-ink outline-none focus:border-primary-500"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Thumbnail Photo Upload / Picture
                  </label>
                  {editYearCard.coverImageUrl && (
                    <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      Photo Active ✓
                    </span>
                  )}
                </div>

                {/* Upload & Drop area */}
                <div
                  onClick={() => editYearFileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleYearCardUpload(file, 'edit');
                  }}
                  className="mt-1.5 flex aspect-[16/7] w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary-300 bg-portal-canvas/50 p-2.5 text-center transition-all hover:border-primary-500 hover:bg-primary-50/40 dark:border-portal-line dark:hover:bg-primary-950/20"
                >
                  {editYearCard.coverImageUrl ? (
                    <div className="relative h-full w-full overflow-hidden rounded-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={editYearCard.coverImageUrl}
                        alt="Thumbnail preview"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity hover:opacity-100">
                        <span className="rounded-lg bg-black/80 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
                          Click or drop to replace photo
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-portal-muted">
                      <UploadCloud className="h-7 w-7 text-primary-600" />
                      <p className="text-xs font-bold text-portal-ink">
                        Click to upload year thumbnail or drag & drop
                      </p>
                      <p className="text-[10.5px] text-portal-muted">
                        JPG, PNG, WebP up to 10MB
                      </p>
                    </div>
                  )}
                </div>

                <input
                  ref={editYearFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleYearCardUpload(f, 'edit');
                  }}
                />

                {/* Upload progress indicator */}
                {uploadingYearImg && (
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-primary-600">
                      <span className="flex items-center gap-1">
                        <Camera className="h-3.5 w-3.5 animate-pulse" />
                        Uploading thumbnail...
                      </span>
                      <span className="font-mono">{yearImgProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full bg-primary-600 transition-all duration-200"
                        style={{ width: `${yearImgProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Direct URL input option */}
                <div className="mt-2.5">
                  <input
                    type="text"
                    value={editYearCard.coverImageUrl}
                    onChange={(e) =>
                      setEditYearCard({ ...editYearCard, coverImageUrl: e.target.value })
                    }
                    className="h-8 w-full rounded-lg border border-portal-line bg-portal-input px-3 font-mono text-[11px] text-portal-ink outline-none focus:border-primary-500"
                    placeholder="Or enter image URL (/districts/galle-thumb.webp)"
                  />
                </div>

                {/* Presets */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-portal-muted">Presets:</span>
                  {DEFAULT_PRESET_IMAGES.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() =>
                        setEditYearCard({ ...editYearCard, coverImageUrl: p.url })
                      }
                      className={cn(
                        'rounded border px-2 py-0.5 text-[10px] font-bold transition-colors',
                        editYearCard.coverImageUrl === p.url
                          ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300'
                          : 'border-portal-line bg-portal-canvas text-portal-ink hover:bg-portal-input'
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Schemes Count Target
                  </label>
                  <input
                    type="number"
                    value={editYearCard.schemesCount}
                    onChange={(e) =>
                      setEditYearCard({
                        ...editYearCard,
                        schemesCount: parseInt(e.target.value) || 0,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Status
                  </label>
                  <select
                    value={editYearCard.status}
                    onChange={(e) =>
                      setEditYearCard({
                        ...editYearCard,
                        status: e.target.value as YearCard['status'],
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  >
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="planning">Planning</option>
                    <option value="delayed">Delayed</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-portal-line pt-4">
                <button
                  type="button"
                  onClick={() => setEditYearCard(null)}
                  className="h-9 rounded-xl border border-portal-line bg-white px-4 text-xs font-bold text-portal-ink hover:bg-portal-input dark:bg-portal-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingYear}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
                >
                  {savingYear ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Year Card Modal */}
      {deleteYearCardId && (
        <ConfirmModal
          open
          title="Delete Year Card?"
          message="Are you sure you want to remove this annual programme card from the district view? Projects under this year will be preserved."
          variant="danger"
          confirmLabel="Delete Card"
          onClose={() => setDeleteYearCardId(null)}
          onConfirm={handleDeleteYearCard}
        />
      )}

      {/* ---------------- MODAL 3: DATA ENTRY MODAL (TO, Admin, PD) ---------------- */}
      {dataEntryProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
            <div className="flex items-start justify-between border-b border-portal-line pb-4">
              <div>
                <span className="rounded bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {dataEntryProject.code} · Year {dataEntryProject.year}
                </span>
                <h3 className="mt-1 font-heading text-lg font-bold text-portal-ink">
                  Field Progress &amp; Data Entry
                </h3>
                <p className="text-xs text-portal-subtext">{dataEntryProject.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setDataEntryProject(null)}
                className="rounded-lg p-1 text-portal-muted hover:bg-portal-input"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleDataEntrySubmit} className="mt-4 space-y-4">
              {/* Physical progress slider + number input */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-emerald-900 dark:text-emerald-300">
                    Physical Progress Percentage (%)
                  </label>
                  <span className="font-mono text-base font-black text-emerald-700 dark:text-emerald-400">
                    {dataEntryPhysical}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={dataEntryPhysical}
                  onChange={(e) => setDataEntryPhysical(parseFloat(e.target.value) || 0)}
                  className="mt-2.5 w-full accent-emerald-600"
                />
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[11px] text-portal-subtext font-semibold">Exact %:</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={dataEntryPhysical}
                    onChange={(e) =>
                      setDataEntryPhysical(
                        Math.min(100, Math.max(0, parseFloat(e.target.value) || 0))
                      )
                    }
                    className="h-8 w-24 rounded-lg border border-portal-line bg-white px-2 font-mono text-xs font-bold text-portal-ink dark:bg-portal-surface"
                  />
                </div>
              </div>

              {/* Financial progress & Status */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Financial Progress (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={dataEntryFinancial}
                    onChange={(e) =>
                      setDataEntryFinancial(
                        Math.min(100, Math.max(0, parseFloat(e.target.value) || 0))
                      )
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  />
                  <p className="mt-0.5 text-[9.5px] text-portal-muted">
                    Utilised ~{' '}
                    {formatLkr((dataEntryProject.budgetAllocated * dataEntryFinancial) / 100)}
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Scheme Operational Status
                  </label>
                  <select
                    value={dataEntryStatus}
                    onChange={(e) => setDataEntryStatus(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  >
                    <option value="on_track">On Track</option>
                    <option value="monitoring">Monitoring</option>
                    <option value="near_completion">Near Completion</option>
                    <option value="delayed">Delayed</option>
                    <option value="on_hold">On Hold</option>
                  </select>
                </div>
              </div>

              {/* Officer remarks */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                  Technical Officer Inspection Notes / Remarks
                </label>
                <textarea
                  rows={3}
                  value={dataEntryRemarks}
                  onChange={(e) => setDataEntryRemarks(e.target.value)}
                  placeholder="e.g. Concrete canal lining Ch. 1+200 completed; steel reinforcement inspection passed. Awaiting IPC measurement sheet..."
                  className="mt-1 w-full rounded-xl border border-portal-line bg-portal-input p-3 text-xs font-medium text-portal-ink outline-none focus:border-primary-500"
                  required
                />
              </div>

              <div className="flex items-center justify-between border-t border-portal-line pt-4">
                <span className="text-[10.5px] font-semibold text-portal-muted">
                  Logged by: {user.fullName || user.role} ({user.role})
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDataEntryProject(null)}
                    className="h-9 rounded-xl border border-portal-line bg-white px-4 text-xs font-bold text-portal-ink hover:bg-portal-input dark:bg-portal-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingDataEntry}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {savingDataEntry ? 'Saving...' : 'Record Data Entry'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- MODAL 4: ADD SCHEME / PROJECT (Admin / PD) ---------------- */}
      {addProjectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
            <div className="flex items-center justify-between border-b border-portal-line pb-4">
              <div>
                <h3 className="font-heading text-lg font-bold text-portal-ink">
                  Register Scheme in {district.name} ({selectedYear || currentYear})
                </h3>
                <p className="mt-0.5 text-xs text-portal-subtext">
                  New project registration under the annual work programme
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddProjectOpen(false)}
                className="rounded-lg p-1 text-portal-muted hover:bg-portal-input"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddProject} className="mt-4 space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                  Scheme / Project Name
                </label>
                <input
                  type="text"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  placeholder="e.g. Baddegama Anicut Downstream Apron Rehabilitation"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Project Code (Leave empty to auto-assign)
                  </label>
                  <input
                    type="text"
                    value={newProjCode}
                    onChange={(e) => setNewProjCode(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                    placeholder="e.g. GAL/25-015"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Project Type
                  </label>
                  <select
                    value={newProjType}
                    onChange={(e) => setNewProjType(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  >
                    <option value="Irrigation">Irrigation</option>
                    <option value="Flood Control">Flood Control</option>
                    <option value="Canal">Canal</option>
                    <option value="Drainage">Drainage</option>
                    <option value="Water Supply">Water Supply</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Contractor
                  </label>
                  <input
                    type="text"
                    value={newProjContractor}
                    onChange={(e) => setNewProjContractor(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                    placeholder="e.g. Ceylon Infra Works Ltd"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Supervising Engineer
                  </label>
                  <input
                    type="text"
                    value={newProjEngineer}
                    onChange={(e) => setNewProjEngineer(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Capital Budget Allocation (LKR)
                  </label>
                  <input
                    type="number"
                    value={newProjBudget}
                    onChange={(e) => setNewProjBudget(parseFloat(e.target.value) || 0)}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                    required
                  />
                  <p className="mt-0.5 text-[9.5px] text-portal-muted">
                    Formatted: {formatLkr(newProjBudget)}
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Initial Status
                  </label>
                  <select
                    value={newProjStatus}
                    onChange={(e) => setNewProjStatus(e.target.value as HubProject['status'])}
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  >
                    <option value="monitoring">Monitoring</option>
                    <option value="on_track">On Track</option>
                    <option value="delayed">Delayed</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-portal-line pt-4">
                <button
                  type="button"
                  onClick={() => setAddProjectOpen(false)}
                  className="h-9 rounded-xl border border-portal-line bg-white px-4 text-xs font-bold text-portal-ink hover:bg-portal-input dark:bg-portal-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProj}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
                >
                  {savingProj ? 'Registering...' : 'Register Scheme'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- MODAL 5: EDIT PROJECT (Admin / PD) ---------------- */}
      {editProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-portal-line bg-white p-6 shadow-2xl dark:bg-portal-surface">
            <div className="flex items-center justify-between border-b border-portal-line pb-4">
              <h3 className="font-heading text-lg font-bold text-portal-ink">
                Edit Scheme · {editProject.code}
              </h3>
              <button
                type="button"
                onClick={() => setEditProject(null)}
                className="rounded-lg p-1 text-portal-muted hover:bg-portal-input"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateProject} className="mt-4 space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                  Scheme Name
                </label>
                <input
                  type="text"
                  value={editProject.name}
                  onChange={(e) => setEditProject({ ...editProject, name: e.target.value })}
                  className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Contractor
                  </label>
                  <input
                    type="text"
                    value={editProject.contractor}
                    onChange={(e) =>
                      setEditProject({ ...editProject, contractor: e.target.value })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Engineer
                  </label>
                  <input
                    type="text"
                    value={editProject.engineer}
                    onChange={(e) =>
                      setEditProject({ ...editProject, engineer: e.target.value })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Allocated Budget (LKR)
                  </label>
                  <input
                    type="number"
                    value={editProject.budgetAllocated}
                    onChange={(e) =>
                      setEditProject({
                        ...editProject,
                        budgetAllocated: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 font-mono text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Status
                  </label>
                  <select
                    value={editProject.status}
                    onChange={(e) =>
                      setEditProject({
                        ...editProject,
                        status: e.target.value as HubProject['status'],
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-portal-line bg-portal-input px-3 text-xs font-bold text-portal-ink outline-none focus:border-primary-500"
                  >
                    <option value="on_track">On Track</option>
                    <option value="monitoring">Monitoring</option>
                    <option value="near_completion">Near Completion</option>
                    <option value="delayed">Delayed</option>
                    <option value="on_hold">On Hold</option>
                  </select>
                </div>
              </div>

              {/* Scheme Banner Photo Upload */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-portal-muted">
                    Scheme Banner Photo / Cover
                  </label>
                  {editProject.coverPhotoUrl && (
                    <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      Photo Active ✓
                    </span>
                  )}
                </div>

                {/* Upload & Drop area */}
                <div
                  onClick={() => editProjFileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleProjectPhotoUpload(file);
                  }}
                  className="mt-1.5 flex aspect-[16/7] w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary-300 bg-portal-canvas/50 p-2.5 text-center transition-all hover:border-primary-500 hover:bg-primary-50/40 dark:border-portal-line dark:hover:bg-primary-950/20"
                >
                  {editProject.coverPhotoUrl ? (
                    <div className="relative h-full w-full overflow-hidden rounded-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={editProject.coverPhotoUrl}
                        alt="Scheme Banner Preview"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity hover:opacity-100">
                        <span className="rounded-lg bg-black/80 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
                          Click or drop to replace banner
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-portal-muted">
                      <UploadCloud className="h-7 w-7 text-primary-600" />
                      <p className="text-xs font-bold text-portal-ink">
                        Click to upload scheme banner or drag & drop
                      </p>
                      <p className="text-[10.5px] text-portal-muted">
                        JPG, PNG, WebP up to 10MB
                      </p>
                    </div>
                  )}
                </div>

                <input
                  ref={editProjFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleProjectPhotoUpload(f);
                  }}
                />

                {/* Upload progress indicator */}
                {uploadingProjImg && (
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-primary-600">
                      <span className="flex items-center gap-1">
                        <Camera className="h-3.5 w-3.5 animate-pulse" />
                        Uploading banner photo...
                      </span>
                      <span className="font-mono">{projImgProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full bg-primary-600 transition-all duration-200"
                        style={{ width: `${projImgProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Quick Presets */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-portal-muted">Presets:</span>
                  {DEFAULT_PRESET_IMAGES.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() =>
                        setEditProject({ ...editProject, coverPhotoUrl: p.url })
                      }
                      className={cn(
                        'rounded border px-2 py-0.5 text-[10px] font-bold transition-colors',
                        editProject.coverPhotoUrl === p.url
                          ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300'
                          : 'border-portal-line bg-portal-canvas text-portal-ink hover:bg-portal-input'
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-portal-line pt-4">
                <button
                  type="button"
                  onClick={() => setEditProject(null)}
                  className="h-9 rounded-xl border border-portal-line bg-white px-4 text-xs font-bold text-portal-ink hover:bg-portal-input dark:bg-portal-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProj}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
                >
                  {savingProj ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Project Modal */}
      {deleteProjectId && (
        <ConfirmModal
          open
          title="Delete Scheme?"
          message="Are you sure you want to delete this project scheme from the monitoring registry? This action cannot be undone."
          variant="danger"
          confirmLabel="Delete Scheme"
          onClose={() => setDeleteProjectId(null)}
          onConfirm={handleDeleteProject}
        />
      )}

      {/* District Photo Cover Inline */}
      {coverOpen && (
        <DistrictCoverInline
          district={district}
          onClose={() => setCoverOpen(false)}
        />
      )}
    </div>
  );
}

function DistrictCoverInline({
  district,
  onClose,
}: {
  district: District;
  onClose: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = { current: null as HTMLInputElement | null };
  const ref = (el: HTMLInputElement | null) => {
    inputRef.current = el;
  };

  async function save() {
    if (!file) return;
    setBusy(true);
    const data = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
      r.readAsDataURL(file);
    });
    const res = await updateDistrictCover({
      districtId: district.id,
      file: { name: file.name, type: file.type, data },
    });
    setBusy(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success('District photo updated');
    onClose();
    window.location.reload();
  }

  return (
    <ConfirmModal
      open
      title={`Change ${district.name} photo`}
      variant="primary"
      confirmLabel="Save photo"
      loading={busy}
      onClose={onClose}
      onConfirm={() => {
        if (file) void save();
      }}
      message={
        <div className="space-y-3">
          <div
            className="flex aspect-video w-full cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-portal-line bg-portal-input"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) {
                setFile(f);
                setPreview(URL.createObjectURL(f));
              }
            }}
            role="button"
            tabIndex={0}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-full w-full rounded-xl object-cover" />
            ) : (
              <p className="text-[11px] font-semibold text-portal-subtext">
                Drop or click — JPG/PNG/WebP, max 5 MB
              </p>
            )}
          </div>
          <input
            ref={ref}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFile(f);
                setPreview(URL.createObjectURL(f));
              }
            }}
          />
        </div>
      }
    />
  );
}
