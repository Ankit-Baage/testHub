"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  Briefcase,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Save,
  Trash2,
  Upload,
  User,
  XCircle,
} from "lucide-react";
import { Avatar } from "../../components/ui/Avatar";
import { idleActionState } from "../../lib/action-state";
import { updateProfileAction } from "./actions";

const MAX_CLIENT_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

type ProfileFormProps = {
  initialName: string;
  initialEmail: string;
  initialDesignation: string;
  initialYearOfJoining: number | null;
  initialAvatarUrl: string | null;
  role: string;
};

export function ProfileForm({
  initialName,
  initialEmail,
  initialDesignation,
  initialYearOfJoining,
  initialAvatarUrl,
  role,
}: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateProfileAction, idleActionState);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const currentYear = new Date().getFullYear();

  const previewUrl = localPreviewUrl ?? (removeAvatar ? null : initialAvatarUrl);

  useEffect(() => {
    return () => {
      if (localPreviewUrl && localPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  function applySelectedFile(file: File | null) {
    setClientError(null);
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setClientError("Please choose a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setClientError("Image must be 2 MB or smaller.");
      return;
    }

    if (localPreviewUrl && localPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    setLocalPreviewUrl(URL.createObjectURL(file));
    setRemoveAvatar(false);
    setSelectedFileName(file.name);
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    applySelectedFile(file);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    if (!file || !fileInputRef.current) return;

    if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_CLIENT_BYTES) {
      applySelectedFile(file);
      return;
    }

    const dt = new DataTransfer();
    dt.items.add(file);
    fileInputRef.current.files = dt.files;
    applySelectedFile(file);
  }

  function handleRemovePhoto() {
    if (localPreviewUrl && localPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setLocalPreviewUrl(null);
    setSelectedFileName(null);
    setRemoveAvatar(Boolean(initialAvatarUrl));
    setClientError(null);
  }

  return (
    <form action={formAction} className="ui-card overflow-hidden">
      <div className="border-b border-line bg-gradient-to-r from-soft/80 via-surface to-surface px-6 py-5">
        <h2 className="text-base font-semibold tracking-tight text-ink">Profile details</h2>
        <p className="mt-0.5 text-sm text-muted">
          Update your photo, full name, role title, and tenure shown across Task Management Center.
        </p>
      </div>

      <div className="space-y-6 p-6">
        <fieldset disabled={pending} className="contents">
          <input type="hidden" name="removeAvatar" value={removeAvatar ? "true" : "false"} />

        {/* Avatar upload section */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col gap-5 rounded-2xl border border-dashed p-5 transition sm:flex-row sm:items-center ${
            isDragging
              ? "border-brand bg-soft/70 ring-4 ring-brand/10"
              : "border-line bg-surface-2 hover:border-brand/40"
          }`}
        >
          <div className="relative shrink-0 self-start sm:self-center">
            <Avatar src={previewUrl} name={initialName} designation={initialDesignation || role} size="xl" className="ring-4 ring-surface" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload profile photo"
              className="absolute -bottom-1.5 -right-1.5 grid h-8 w-8 place-items-center rounded-xl border border-line bg-surface text-brand shadow-sm transition hover:border-brand hover:bg-soft"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <p className="text-sm font-semibold text-ink">Profile photo</p>
              <p className="text-xs text-muted">
                Drag and drop an image here, or choose a file. PNG, JPEG, WebP, or GIF up to 2 MB.
              </p>
              {selectedFileName && (
                <p className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-soft px-2 py-0.5 text-xs font-medium text-brand">
                  Selected: {selectedFileName}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                id="avatar-upload"
                name="avatar"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="ui-btn-secondary px-3.5 py-2 text-xs"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {previewUrl ? "Change photo" : "Upload photo"}
              </button>
              {previewUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="ui-btn-danger px-3.5 py-2 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>

            {clientError && (
              <p role="alert" className="text-xs font-medium text-danger">
                {clientError}
              </p>
            )}
          </div>
        </div>

        {/* Form fields */}
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="profile-name" className="ui-label">
              Full name <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="profile-name"
                name="name"
                type="text"
                required
                maxLength={120}
                defaultValue={initialName}
                placeholder="e.g. Priya Sharma"
                className="ui-input pl-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-designation" className="ui-label">
              Designation
            </label>
            <div className="relative">
              <Briefcase className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="profile-designation"
                name="designation"
                type="text"
                maxLength={100}
                defaultValue={initialDesignation}
                placeholder="e.g. Senior QA Engineer"
                className="ui-input pl-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-year" className="ui-label">
              Year of joining
            </label>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="profile-year"
                name="yearOfJoining"
                type="number"
                min={1950}
                max={currentYear + 1}
                step={1}
                defaultValue={initialYearOfJoining ?? ""}
                placeholder={`e.g. ${currentYear}`}
                className="ui-input pl-10 tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-email" className="ui-label">
              Work email (read-only)
            </label>
            <input
              id="profile-email"
              type="email"
              value={initialEmail}
              disabled
              className="ui-input cursor-not-allowed bg-surface-2 text-muted"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-role" className="ui-label">
              Workspace role
            </label>
            <input
              id="profile-role"
              type="text"
              value={role.charAt(0).toUpperCase() + role.slice(1)}
              disabled
              className="ui-input cursor-not-allowed bg-surface-2 text-muted"
            />
          </div>
        </div>
        </fieldset>

        {state.message && (
          <div
            role="status"
            className={
              state.ok
                ? "flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-success-soft px-4 py-3 text-sm font-medium text-success"
                : "flex items-center gap-2.5 rounded-xl border border-rose-200 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
            }
          >
            {state.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{state.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <p className="text-xs text-muted">Changes appear immediately across dashboards and team views.</p>
          <button type="submit" disabled={pending || Boolean(clientError)} className="ui-btn">
            {pending ? (
              <>
                <Clock className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving changes...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                Save profile
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}

