'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  Droplets,
  Building2,
  Activity,
  AlertTriangle,
  Info,
  Pencil,
  ShieldCheck,
  CheckCircle2,
  X,
  Camera,
  UploadCloud,
  FileCheck,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SessionUser } from '@/lib/auth/types';
import { isAdminRole } from '@/lib/auth/roles';
import { districtSlug, visibleDistricts } from '@/lib/org';
import type { DistrictCard } from '@/lib/data/district-hub-store';
import { cn } from '@/lib/utils';

type DistrictCommandCardsProps = {
  user: SessionUser;
  basePath: string;
};

const DISTRICT_ENGINEERS: Record<string, string[]> = {
  galle: [
    'Eng. M.D. Senaratne (DE)',
    'Eng. K. Silva (TO)',
    'Eng. S. Wickramasinghe (DEO)',
    'C. Rajapaksa (Admin)',
  ],
  matara: [
    'Eng. S.K. Wanigasooriya (DE)',
    'Eng. N. Fernando (TO)',
    'Eng. N. Jayawardena (DEO)',
    'Eng. A. Bandara (Civil)',
  ],
  hambantota: [
    'Eng. C.A. Samaradiwakara (DE)',
    'Eng. R. Karunaratne (DEO)',
    'D. Perera (EA)',
    'Eng. M. Herath (Water)',
  ],
};

const DEFAULT_PRESET_IMAGES = [
  { label: 'Galle Thumb (Cropped)', url: '/districts/galle-thumb.webp' },
  { label: 'Matara Thumb (Cropped)', url: '/districts/matara-thumb.webp' },
  { label: 'Hambantota Thumb (Cropped)', url: '/districts/hambantota-thumb.webp' },
];

export function DistrictCommandCards({ user, basePath }: DistrictCommandCardsProps) {
  const [cards, setCards] = useState<DistrictCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingCard, setEditingCard] = useState<DistrictCard | null>(null);
  const [saving, setSaving] = useState(false);

  // Photo upload states with progress indicator
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canManage = isAdminRole(user.role);
  // PD sees the province; admin and TO see only their assigned district.
  const allowedSlugs = new Set(visibleDistricts(user.role, user.district).map(districtSlug));
  const visibleCards = cards.filter((card) => allowedSlugs.has(card.slug.toLowerCase()));

  async function loadCards() {
    try {
      const res = await fetch('/api/district-cards', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.cards && data.cards.length > 0) {
          setCards(data.cards);
        }
      }
    } catch (err) {
      console.error('Failed to load district cards:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCards();
  }, []);

  // Handle banner photo file upload with progress indicator
  async function handleFileUpload(file: File) {
    if (!editingCard) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (JPG, PNG, WebP)');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image size must be less than 10MB');
      return;
    }

    // Local instant preview
    const localUrl = URL.createObjectURL(file);
    setUploadedPreview(localUrl);

    setUploading(true);
    setUploadProgress(15);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('districtId', editingCard.id);

    try {
      // Simulate stepped progress indicator
      const progressTimer = setInterval(() => {
        setUploadProgress((prev) => (prev >= 85 ? prev : prev + 25));
      }, 150);

      const res = await fetch('/api/district-cards/upload', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressTimer);
      setUploadProgress(100);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Upload failed');
      }

      const data = await res.json();
      setEditingCard((prev) => (prev ? { ...prev, coverImageUrl: data.url } : null));
      toast.success('Banner photo uploaded successfully!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error uploading photo';
      toast.error(msg);
      setUploadedPreview(null);
    } finally {
      setTimeout(() => {
        setUploading(false);
        setUploadProgress(0);
      }, 600);
    }
  }

  async function handleSaveCard(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingCard) return;

    setSaving(true);
    try {
      const res = await fetch('/api/district-cards', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingCard.id,
          updates: {
            title: editingCard.title,
            leadEngineer: editingCard.leadEngineer,
            bannerCaption: editingCard.bannerCaption,
            coverImageUrl: editingCard.coverImageUrl,
            alert: editingCard.alert,
          },
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to save card');
      }

      toast.success(`${editingCard.title} updated successfully`);
      setEditingCard(null);
      setUploadedPreview(null);
      void loadCards();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating card';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  function getDistrictIcon(slug: string) {
    if (slug === 'galle') {
      return (
        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-sky-300 bg-sky-50 text-sky-700 shadow-sm dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
          <Droplets className="h-5 w-5" strokeWidth={2} />
        </div>
      );
    }
    if (slug === 'matara') {
      return (
        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-teal-300 bg-teal-50 text-teal-700 shadow-sm dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
          <Building2 className="h-5 w-5" strokeWidth={2} />
        </div>
      );
    }
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-300 bg-cyan-50 text-cyan-700 shadow-sm dark:border-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300">
        <Activity className="h-5 w-5" strokeWidth={2} />
      </div>
    );
  }

  if (allowedSlugs.size === 0) return null;

  if (loading && cards.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {Array.from({ length: allowedSlugs.size }, (_, i) => (
          <div
            key={i}
            className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40"
          />
        ))}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-lg font-extrabold tracking-tight text-portal-ink sm:text-xl">
              District Command Hubs
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-primary-200 bg-primary-50 px-2.5 py-0.5 text-[10px] font-extrabold text-primary-700 dark:border-primary-800/60 dark:bg-primary-950/40 dark:text-primary-300">
              <ShieldCheck className="h-3 w-3 text-primary-600" /> Created by PD
            </span>
          </div>
          <p className="mt-0.5 text-xs text-portal-subtext">
            Southern Province Irrigation Divisions · Fully dynamic real-time project metrics &amp; registers
          </p>
        </div>

        {canManage && (
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Click &ldquo;Edit Card&rdquo; on any district to update banner photo or assigned engineer
          </span>
        )}
      </div>

      {/* District cards scoped to the signed-in role */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {visibleCards.map((card) => {
          const buttonBg =
            card.buttonTone === 'teal'
              ? 'bg-[#006666] hover:bg-[#007a7a]'
              : 'bg-[#0B2545] hover:bg-[#133763]';

          return (
            <article
              key={card.id}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-200 hover:shadow-md dark:border-slate-800 dark:bg-portal-surface"
            >
              {/* Card Top / Header */}
              <div className="p-5 pb-3">
                {/* Top Chips row & Icon */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {card.deoCode}
                    </span>
                    <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                      {card.activeSchemesText}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCard({ ...card });
                          setUploadedPreview(null);
                        }}
                        title="Edit district card details"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {getDistrictIcon(card.slug)}
                  </div>
                </div>

                {/* Office Title & Assigned District Engineer */}
                <div className="mt-3">
                  <h3 className="font-heading text-[19px] font-bold leading-snug tracking-tight text-slate-900 dark:text-white">
                    {card.title}
                  </h3>
                  <div className="mt-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-600 dark:text-slate-300">
                    <UserCheck className="h-3.5 w-3.5 text-primary-600" />
                    <span>Lead Engineer:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {card.leadEngineer}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-wide text-primary-600 dark:text-primary-400">
                      <ShieldCheck className="h-3 w-3" /> Created by {card.createdBy || 'PD'}
                    </span>
                  </div>
                </div>

                {/* Division Photo Banner with Pill Overlay */}
                <div className="relative mt-3.5 h-28 w-full overflow-hidden rounded-xl border border-slate-200/80 bg-slate-900 dark:border-slate-700">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.coverImageUrl || '/districts/galle-thumb.webp'}
                    alt={card.bannerCaption}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute inset-x-2 bottom-2">
                    <span className="inline-block max-w-full truncate rounded bg-black/75 px-2.5 py-1 text-[10.5px] font-bold text-white shadow-sm backdrop-blur-sm">
                      {card.bannerCaption}
                    </span>
                  </div>
                </div>

                {/* Capital Allocation & Physical/Financial (Dynamic) */}
                <div className="mt-4 grid grid-cols-2 gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
                  <div>
                    <p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      CAPITAL ALLOCATION
                    </p>
                    <p className="mt-0.5 font-heading text-[18px] font-black tracking-tight text-slate-900 dark:text-white">
                      {card.capitalAllocation}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      PHYSICAL / FINANCIAL
                    </p>
                    <p className="mt-0.5 font-mono text-[13.5px] font-extrabold tracking-tight text-slate-800 dark:text-slate-200">
                      {card.physicalFinancial}
                    </p>
                  </div>
                </div>

                {/* Milestone Completion (Dynamic) */}
                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-700 dark:text-slate-300">Milestone Completion</span>
                    <span className="font-mono text-slate-900 dark:text-white">
                      {card.milestoneText}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={cn(
                        'h-full transition-all duration-500',
                        card.physicalPct >= 70
                          ? 'bg-[#006666]'
                          : card.physicalPct >= 60
                          ? 'bg-[#0B2545]'
                          : 'bg-[#D9381E]'
                      )}
                      style={{ width: `${Math.min(100, Math.max(0, card.milestoneCompletion))}%` }}
                    />
                  </div>
                </div>

                {/* Alert Box */}
                <div className="mt-3.5">
                  {card.alert.type === 'flagged' ? (
                    <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/90 p-2.5 text-sky-900 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-300">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                      <p className="text-[11px] font-bold leading-snug">{card.alert.text}</p>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/90 p-2.5 text-red-900 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300">
                      <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
                      <p className="text-[11px] font-bold leading-snug">{card.alert.text}</p>
                    </div>
                  )}
                </div>

                {/* Key Active Schemes (Dynamic) */}
                <div className="mt-3.5">
                  <p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    KEY ACTIVE SCHEMES:
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {card.keyActiveSchemes.map((scheme, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300"
                      >
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                        <span className="leading-snug">{scheme}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Bottom Action Button */}
              <div className="p-4 pt-2">
                <Link
                  href={`${basePath}/overview/districts/${card.slug}`}
                  className={cn(
                    'flex h-11 w-full items-center justify-between rounded-xl px-4 text-xs font-extrabold text-white shadow-sm transition-all duration-200 hover:shadow hover:opacity-95',
                    buttonBg
                  )}
                >
                  <span>{card.buttonText}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Clean Edit District Card Modal (Admin / PD) - Fully Dynamic & Uploadable */}
      {editingCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-portal-surface">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                  Manage {editingCard.title}
                </h3>
                <span className="rounded bg-primary-100 px-2 py-0.5 text-[10px] font-extrabold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                  Created by PD
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingCard(null);
                  setUploadedPreview(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCard} className="mt-4 space-y-4">
              {/* District Office Title */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  District Office Title
                </label>
                <input
                  type="text"
                  value={editingCard.title}
                  onChange={(e) =>
                    setEditingCard({ ...editingCard, title: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-300 bg-portal-input px-3 text-xs font-bold text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:text-white"
                  required
                />
              </div>

              {/* Assigned District Engineer (Name & Dropdown) */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-primary-600" />
                  Assigned District Engineer
                </label>
                <div className="mt-1 space-y-2">
                  <input
                    type="text"
                    value={editingCard.leadEngineer}
                    onChange={(e) =>
                      setEditingCard({ ...editingCard, leadEngineer: e.target.value })
                    }
                    placeholder="Enter or select assigned district engineer"
                    className="h-9 w-full rounded-xl border border-slate-300 bg-portal-input px-3 text-xs font-bold text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:text-white"
                    required
                  />

                  {DISTRICT_ENGINEERS[editingCard.slug] && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-slate-500 font-semibold">
                        Assign Engineer:
                      </span>
                      {DISTRICT_ENGINEERS[editingCard.slug].map((eng) => (
                        <button
                          key={eng}
                          type="button"
                          onClick={() =>
                            setEditingCard({ ...editingCard, leadEngineer: eng })
                          }
                          className={cn(
                            'rounded-lg border px-2 py-0.5 text-[10.5px] font-bold transition-colors',
                            editingCard.leadEngineer === eng
                              ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          )}
                        >
                          {eng}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Division Banner Caption (Pill text over photo) */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Division Banner Caption (Pill text over photo)
                </label>
                <input
                  type="text"
                  value={editingCard.bannerCaption}
                  onChange={(e) =>
                    setEditingCard({ ...editingCard, bannerCaption: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-slate-300 bg-portal-input px-3 text-xs font-bold text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:text-white"
                  required
                />
              </div>

              {/* ---------------- BANNER PHOTO UPLOAD WITH PROGRESS INDICATOR ---------------- */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Camera className="h-4 w-4 text-primary-600" />
                    Upload District Banner Photo
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold">
                    JPG, PNG, WebP · Max 10MB
                  </span>
                </label>

                {/* Upload Drag & Drop Area */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleFileUpload(file);
                  }}
                  className="mt-2.5 flex aspect-[16/6] w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary-300 bg-white p-3 text-center transition-all hover:border-primary-500 hover:bg-primary-50/40 dark:border-slate-700 dark:bg-portal-surface"
                >
                  {uploadedPreview || editingCard.coverImageUrl ? (
                    <div className="relative h-full w-full overflow-hidden rounded-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={uploadedPreview || editingCard.coverImageUrl}
                        alt="Banner Preview"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity hover:opacity-100">
                        <span className="rounded-lg bg-black/75 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm">
                          Click or drag to change image
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-500">
                      <UploadCloud className="h-8 w-8 text-primary-600" />
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Drop your photo here, or browse
                      </p>
                      <p className="text-[10.5px] text-slate-400">
                        Supports high-resolution camera photos, field photos, and drone shots
                      </p>
                    </div>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileUpload(file);
                  }}
                />

                {/* Upload Progress Indicator Bar */}
                {uploading && (
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-primary-700 dark:text-primary-300">
                      <span className="flex items-center gap-1">
                        <Camera className="h-3.5 w-3.5 animate-pulse" />
                        Uploading photo...
                      </span>
                      <span className="font-mono">{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full bg-primary-600 transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Preset Thumbnails */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-500">Quick Presets:</span>
                  {DEFAULT_PRESET_IMAGES.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setEditingCard({ ...editingCard, coverImageUrl: preset.url });
                        setUploadedPreview(null);
                      }}
                      className={cn(
                        'rounded border px-2 py-0.5 text-[10px] font-bold transition-colors',
                        editingCard.coverImageUrl === preset.url
                          ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ---------------- LIVE DYNAMIC METRICS BOX (AUTO-CALCULATED) ---------------- */}
              <div className="rounded-2xl border border-primary-200 bg-primary-50/50 p-4 dark:border-primary-900/40 dark:bg-primary-950/20">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary-600 dark:text-primary-400" />
                  <h4 className="text-xs font-extrabold text-primary-900 dark:text-primary-200">
                    Live Dynamic Metrics (Calculated from Project Register)
                  </h4>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  These metrics update automatically whenever schemes are added or progress is entered by officers:
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-primary-200/60 bg-white p-2.5 dark:border-slate-700 dark:bg-portal-surface">
                    <p className="text-[9px] font-bold uppercase text-slate-400">Active Schemes</p>
                    <p className="font-heading text-xs font-extrabold text-slate-900 dark:text-white">
                      {editingCard.activeSchemesText}
                    </p>
                  </div>

                  <div className="rounded-xl border border-primary-200/60 bg-white p-2.5 dark:border-slate-700 dark:bg-portal-surface">
                    <p className="text-[9px] font-bold uppercase text-slate-400">Capital Target</p>
                    <p className="font-heading text-xs font-extrabold text-slate-900 dark:text-white">
                      {editingCard.capitalAllocation}
                    </p>
                  </div>

                  <div className="rounded-xl border border-primary-200/60 bg-white p-2.5 dark:border-slate-700 dark:bg-portal-surface">
                    <p className="text-[9px] font-bold uppercase text-slate-400">Phys / Fin %</p>
                    <p className="font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                      {editingCard.physicalFinancial}
                    </p>
                  </div>

                  <div className="rounded-xl border border-primary-200/60 bg-white p-2.5 dark:border-slate-700 dark:bg-portal-surface">
                    <p className="text-[9px] font-bold uppercase text-slate-400">Milestone %</p>
                    <p className="font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                      {editingCard.milestoneText}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  <p className="text-[9.5px] font-bold uppercase text-slate-400">
                    Active Schemes Preview:
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {editingCard.keyActiveSchemes.map((s, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-200"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Alert Banner Note */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Alert Banner Note
                  </label>
                  <input
                    type="text"
                    value={editingCard.alert.text}
                    onChange={(e) =>
                      setEditingCard({
                        ...editingCard,
                        alert: { ...editingCard.alert, text: e.target.value },
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-slate-300 bg-portal-input px-3 text-xs font-bold text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:text-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Alert Tone
                  </label>
                  <select
                    value={editingCard.alert.type}
                    onChange={(e) =>
                      setEditingCard({
                        ...editingCard,
                        alert: {
                          ...editingCard.alert,
                          type: e.target.value as 'delayed' | 'flagged' | 'on_track',
                        },
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border border-slate-300 bg-portal-input px-3 text-xs font-bold text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:text-white"
                  >
                    <option value="delayed">Delayed (Red alert with bell)</option>
                    <option value="flagged">Flagged / Review (Light blue with info)</option>
                    <option value="on_track">On Track (Emerald tone)</option>
                  </select>
                </div>
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCard(null);
                    setUploadedPreview(null);
                  }}
                  className="h-10 rounded-xl border border-slate-300 bg-white px-5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-600 px-6 text-xs font-bold text-white shadow-sm transition-colors hover:bg-primary-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
