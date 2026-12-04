import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      aria-label="The Katalyst by Klaryze — home"
      className={cn("inline-flex items-center gap-2.5 leading-none", className)}
    >
      <Image src="/images/katalyst-logo.png" alt="" width={40} height={40} priority className="size-8 shrink-0 md:size-10" />
      <span className="flex flex-col">
      <span className="font-heading text-lg font-semibold tracking-tight lowercase">
        the katalyst.
      </span>
      <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
        by klaryze
      </span>
      </span>
    </Link>
  );
}
