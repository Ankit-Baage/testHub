import Image from "next/image";

type DevCrewMarkProps = {
  className?: string;
  alt?: string;
  priority?: boolean;
};

export function DevCrewMark({ className = "h-6 w-6", alt = "Task Management Center", priority = false }: DevCrewMarkProps) {
  return (
    <Image
      src="/logo__login.png"
      width={44}
      height={44}
      alt={alt}
      priority={priority}
      className={`shrink-0 rounded-lg object-contain ${className}`}
    />
  );
}

