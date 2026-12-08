import Link from "next/link";
import { BookOpen, Briefcase, CircleHelp, Files, Gamepad2, House, Mail, Trophy, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Each destination gets a little icon that pops while its link is hovered or focused.
const ICONS: Record<string, { icon: LucideIcon; motion: string }> = {
  "/": { icon: House, motion: "hop" },
  "/about": { icon: CircleHelp, motion: "wobble" },
  "/projects": { icon: Files, motion: "fan" },
  "/experience": { icon: Briefcase, motion: "hop" },
  "/achievements": { icon: Trophy, motion: "rise" },
  "/playground": { icon: Gamepad2, motion: "shake" },
  "/journal": { icon: BookOpen, motion: "flip" },
  "/contact": { icon: Mail, motion: "fly" },
};

/**
 * A navigation link with a hover icon animation. `"collapse"` (header) shows only the icon; the label slides out sideways on hover and stays out for the
 * current page; `"above"` pops the icon over the label; `"beside"` pops it next to the label (footer);
 * `"inline"` always shows it before the label (mobile menu, where there is no hover).
 */
export function NavLinkFx({ href, label, placement, active, className, ...rest }: { href: string; label: string; placement: "above" | "beside" | "collapse" | "inline"; active?: boolean; className?: string } & Omit<React.ComponentProps<typeof Link>, "href" | "className" | "children">) {
  const entry = ICONS[href];
  const Icon = entry?.icon;
  if (placement === "collapse" && Icon) {
    return (
      <Link href={href} aria-label={label} data-active={active ? "true" : "false"} className={cn("nav-fx nav-fx-collapse group/nav inline-flex h-10 items-center rounded-full px-3 transition-[background-color,color] duration-200 hover:bg-foreground/[.12] focus-visible:bg-foreground/[.12] data-[active=true]:bg-foreground/[.09]", className)} {...rest}>
        <span aria-hidden data-motion={entry.motion} className="nav-fx-icon flex shrink-0 items-center text-muted-foreground transition-colors group-hover/nav:text-brand-ink group-focus-visible/nav:text-brand-ink group-data-[active=true]/nav:text-brand-ink">
          <Icon className="size-[18px]" strokeWidth={2.1} />
        </span>
        {/* the label: a column that opens from zero width, so the link grows sideways */}
        <span className="grid grid-cols-[0fr] transition-[grid-template-columns,opacity] duration-300 ease-[cubic-bezier(.22,1,.36,1)] opacity-0 group-hover/nav:grid-cols-[1fr] group-hover/nav:opacity-100 group-focus-visible/nav:grid-cols-[1fr] group-focus-visible/nav:opacity-100 group-data-[active=true]/nav:grid-cols-[1fr] group-data-[active=true]/nav:opacity-100">
          <span className="min-w-0 overflow-hidden whitespace-nowrap pl-2">{label}</span>
        </span>
      </Link>
    );
  }
  if (placement === "inline") {
    return (
      <Link href={href} className={cn("flex items-center gap-3", className)} {...rest}>
        {Icon && <Icon aria-hidden className="size-5 shrink-0 text-brand-ink" strokeWidth={2} />}
        {label}
      </Link>
    );
  }
  return (
    <Link href={href} className={cn("nav-fx group/nav relative inline-flex items-center", className)} {...rest}>
      {label}
      {Icon && (
        <span aria-hidden data-motion={entry.motion} className={cn("nav-fx-icon pointer-events-none absolute text-brand-ink", placement === "above" ? "-top-4 inset-x-0 flex justify-center" : "inset-y-0 left-full ml-2 flex items-center")}>
          <Icon className="size-3.5" strokeWidth={2.25} />
        </span>
      )}
    </Link>
  );
}
