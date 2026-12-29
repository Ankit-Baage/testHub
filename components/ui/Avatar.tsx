type AvatarSize = 24 | 32 | 40 | 64;
type LegacySize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_PX: Record<AvatarSize | LegacySize, number> = {
  24: 24,
  32: 32,
  40: 40,
  64: 64,
  xs: 24,
  sm: 32,
  md: 40,
  lg: 64,
  xl: 64,
};

const RADIUS: Record<"circle" | "square", Record<AvatarSize, string>> = {
  circle: { 24: "rounded-full", 32: "rounded-full", 40: "rounded-full", 64: "rounded-full" },
  square: { 24: "rounded-md", 32: "rounded-lg", 40: "rounded-xl", 64: "rounded-2xl" },
};

const PALETTE = [
  { bg: "bg-indigo-600", text: "text-white" },
  { bg: "bg-violet-600", text: "text-white" },
  { bg: "bg-sky-600", text: "text-white" },
  { bg: "bg-emerald-600", text: "text-white" },
  { bg: "bg-teal-600", text: "text-white" },
  { bg: "bg-amber-500", text: "text-white" },
  { bg: "bg-rose-600", text: "text-white" },
  { bg: "bg-fuchsia-600", text: "text-white" },
  { bg: "bg-cyan-700", text: "text-white" },
  { bg: "bg-slate-700", text: "text-white" },
] as const;

const DESIGNATION_STYLES = {
  admin: { bg: "bg-brand-navy", text: "text-white", ring: "ring-brand-navy", shape: "circle" },
  lead: { bg: "bg-brand", text: "text-white", ring: "ring-brand", shape: "circle" },
  frontend: { bg: "bg-brand-sky", text: "text-brand-navy-deep", ring: "ring-brand-sky", shape: "circle" },
  backend: { bg: "bg-sky-700", text: "text-white", ring: "ring-sky-700", shape: "circle" },
  tester: { bg: "bg-success", text: "text-white", ring: "ring-success", shape: "circle" },
  designer: { bg: "bg-accent", text: "text-brand-navy-deep", ring: "ring-accent", shape: "circle" },
} as const;

function designationKey(designation?: string | null): keyof typeof DESIGNATION_STYLES | null {
  const normalized = (designation ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (["admin", "administrator"].includes(normalized)) return "admin";
  if (["lead", "tech lead", "team lead", "engineering lead"].includes(normalized)) return "lead";
  if (["frontend", "front-end", "frontend engineer", "front-end engineer"].includes(normalized)) return "frontend";
  if (["backend", "back-end", "backend engineer", "back-end engineer"].includes(normalized)) return "backend";
  if (["tester", "qa", "qa tester", "quality assurance"].includes(normalized)) return "tester";
  if (["designer", "ui designer", "ux designer", "ui/ux designer"].includes(normalized)) return "designer";
  return null;
}

export function avatarShapeForDesignation(designation?: string | null): "circle" | "square" {
  const key = designationKey(designation);
  return key ? DESIGNATION_STYLES[key].shape : "circle";
}

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function avatarColor(name: string) {
  return PALETTE[hashName(name || "?") % PALETTE.length];
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    const word = Array.from(parts[0]);
    return word.slice(0, 2).join("").toUpperCase();
  }
  return `${Array.from(parts[0])[0] ?? ""}${Array.from(parts[parts.length - 1])[0] ?? ""}`.toUpperCase();
}

export type AvatarStatus = "active" | "inactive" | "busy" | "none";

type Props = {
  src?: string | null;
  name: string;
  designation?: string | null;
  size?: AvatarSize | LegacySize;
  /** Circles for people, rounded squares for teams/workspaces. */
  shape?: "circle" | "square";
  /** Status dot (quarter of avatar width), bottom-right with 2px ring. */
  status?: AvatarStatus;
  /** Ring color class matching the surface behind the avatar. */
  ringClassName?: string;
  className?: string;
  title?: string;
};

function statusColor(status: AvatarStatus): string {
  if (status === "active") return "bg-emerald-500";
  if (status === "busy") return "bg-amber-500";
  if (status === "inactive") return "bg-slate-400";
  return "";
}

export function Avatar({
  src,
  name,
  designation,
  size = 32,
  shape,
  status = "none",
  ringClassName = "ring-canvas",
  className = "",
  title,
}: Props) {
  const px = SIZE_PX[size];
  const styleKey = designationKey(designation);
  const designationStyle = styleKey ? DESIGNATION_STYLES[styleKey] : null;
  const avatarShape = shape ?? designationStyle?.shape ?? "circle";
  const radius = RADIUS[avatarShape][px as AvatarSize];
  const initials = getInitials(name);
  const color = designationStyle ?? avatarColor(name);
  const fontSize = Math.max(9, Math.round(px * 0.4));
  const dot = Math.max(8, Math.round(px * 0.25));
  const showDot = status !== "none";
  const label = title ?? name;

  return (
    <span
      className={`relative inline-flex shrink-0 align-middle ${className}`}
      style={{ width: px, height: px }}
      title={label}
    >
      {src ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={src}
          alt={name}
          width={px}
          height={px}
          className={`${radius} h-full w-full border border-line/70 object-cover shadow-xs ring-2 ${designationStyle?.ring ?? "ring-line"}`}
          style={{ width: px, height: px }}
        />
      ) : (
        <span
          aria-label={name}
          role="img"
          className={`${radius} ${color.bg} ${color.text} grid h-full w-full place-items-center font-semibold tracking-tight shadow-sm ring-1 ring-black/5`}
          style={{ fontSize, lineHeight: 1 }}
        >
          {initials}
        </span>
      )}
      {showDot && (
        <span
          aria-label={status}
          className={`absolute bottom-0 right-0 block rounded-full ring-2 ${ringClassName} ${statusColor(status)}`}
          style={{ width: dot, height: dot }}
        />
      )}
    </span>
  );
}

export type AvatarStackPerson = {
  id?: string | number;
  name: string;
  src?: string | null;
  designation?: string | null;
  status?: AvatarStatus;
};

export function AvatarStack({
  people,
  size = 32,
  max = 4,
  shape,
  ringClassName = "ring-canvas",
  className = "",
}: {
  people: AvatarStackPerson[];
  size?: AvatarSize | LegacySize;
  max?: number;
  shape?: "circle" | "square";
  ringClassName?: string;
  className?: string;
}) {
  const px = SIZE_PX[size];
  const shown = people.slice(0, max);
  const extra = Math.max(0, people.length - shown.length);
  const overlap = Math.round(px * 0.3);
  const fontSize = Math.max(9, Math.round(px * 0.36));
  const radius = RADIUS[shape ?? "circle"][px as AvatarSize];

  return (
    <div className={`flex items-center ${className}`} aria-label={`${people.length} people`}>
      {shown.map((person, index) => (
        <span
          key={person.id ?? `${person.name}-${index}`}
          className={`relative ${RADIUS[shape ?? avatarShapeForDesignation(person.designation)][px as AvatarSize]} ring-2 ${ringClassName}`}
          style={{ marginLeft: index === 0 ? 0 : -overlap, zIndex: shown.length - index }}
        >
          <Avatar
            src={person.src}
            name={person.name}
            designation={person.designation}
            size={size}
            shape={shape}
            status={person.status ?? "none"}
            ringClassName={ringClassName}
          />
        </span>
      ))}
      {extra > 0 && (
        <span
          className={`${radius} relative grid place-items-center bg-slate-200 font-semibold text-slate-700 ring-2 ${ringClassName}`}
          style={{ width: px, height: px, marginLeft: -overlap, fontSize, zIndex: 0 }}
          aria-label={`${extra} more`}
          title={`${extra} more`}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
