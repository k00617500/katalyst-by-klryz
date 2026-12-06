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
 * A navigation link with a hover icon animation. `"reserved"` keeps room beside the label for the icon so neighbouring links never move (header); `"above"` pops it over the label;
 * `"beside"` pops it next to the label (footer and the mobile menu).
 */
export function NavLinkFx({ href, label, placement, className, ...rest }: { href: string; label: string; placement: "above" | "beside" | "reserved"; className?: string } & Omit<React.ComponentProps<typeof Link>, "href" | "className" | "children">) {
  const entry = ICONS[href];
  const Icon = entry?.icon;
  return (
    <Link href={href} className={cn("nav-fx group/nav relative inline-flex items-center", placement === "reserved" && "pr-[1.2rem]", className)} {...rest}>
      {label}
      {Icon && (
        <span aria-hidden data-motion={entry.motion} className={cn("nav-fx-icon pointer-events-none absolute text-brand-ink", placement === "above" ? "-top-4 inset-x-0 flex justify-center" : placement === "reserved" ? "inset-y-0 right-0 flex items-center" : "inset-y-0 left-full ml-2 flex items-center")}>
          <Icon className="size-3.5" strokeWidth={2.25} />
        </span>
      )}
    </Link>
  );
}
