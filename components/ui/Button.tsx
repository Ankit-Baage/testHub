import Link from "next/link";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "danger";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  primary: "ui-btn",
  secondary: "ui-btn-secondary",
  danger: "ui-btn-danger",
};

const sizes: Record<Size, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "",
};

type CommonProps = {
  variant?: Variant;
  size?: Size;
  icon?: React.ReactNode;
  loading?: boolean;
  className?: string;
  children: React.ReactNode;
};

type ButtonProps = CommonProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

export function Button({
  variant = "primary",
  size = "md",
  icon,
  loading = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {loading ? <Spinner size="xs" label="Working" /> : icon}
      {children}
    </button>
  );
}

type LinkButtonProps = CommonProps & {
  href: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  "aria-label"?: string;
};

export function LinkButton({
  variant = "secondary",
  size = "md",
  icon,
  className = "",
  children,
  href,
  ...rest
}: LinkButtonProps) {
  return (
    <Link href={href} className={`${variants[variant]} ${sizes[size]} ${className}`} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
