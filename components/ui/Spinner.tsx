import { Loader2 } from "lucide-react";

type Props = {
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  label?: string;
};

const sizes = {
  xs: "h-3 w-3",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

export function Spinner({ size = "md", className = "", label = "Loading" }: Props) {
  return (
    <Loader2
      role="status"
      aria-label={label}
      className={`animate-spin ${sizes[size]} ${className}`}
    />
  );
}
