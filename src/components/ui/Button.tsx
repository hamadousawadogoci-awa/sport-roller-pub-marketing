// Bouton de la charte : "primary" = fond néon, "outline" = contour néon, "ghost" = discret.
// Rendu en lien (<Link>) si `href` est fourni, sinon en <button>.
import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "outline" | "ghost";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background,box-shadow,color] duration-200 disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-neon text-bg hover:bg-neon-soft hover:shadow-neon",
  outline: "border border-neon text-neon hover:bg-neon hover:text-bg",
  ghost: "text-text hover:text-neon",
};

const sizes: Record<Size, string> = {
  sm: "min-h-9 px-4 text-sm",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-7 text-base",
};

type CommonProps = { variant?: Variant; size?: Size; className?: string };

type ButtonProps =
  | (CommonProps & { href: string } & Omit<ComponentProps<typeof Link>, "href" | "className">)
  | (CommonProps & { href?: undefined } & Omit<ComponentProps<"button">, "className">);

export default function Button({ variant = "primary", size = "md", className = "", ...props }: ButtonProps) {
  const classes = `${base} ${variants[variant]} ${sizes[size]} ${className}`;
  if (props.href !== undefined) {
    return <Link {...props} className={classes} />;
  }
  const { type = "button", ...rest } = props;
  return <button type={type} {...rest} className={classes} />;
}
