"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ArrowUpRight, FileDown } from "lucide-react";
import { navigation } from "@/data/navigation";
import { track } from "@/lib/analytics/track";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SoundToggle } from "@/components/providers/sound-provider";
import { NavLinkFx } from "@/components/layout/nav-link-fx";
import { Logo } from "@/components/layout/logo";
import { FollowersWidget } from "@/components/layout/followers-widget";
import { LiveViewers } from "@/components/layout/live-viewers";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Close the menu once the tapped page arrives. The page-fade (PageFx) takes over link clicks before
  // SheetClose can see them, so SheetClose alone only covers a tap on the current page.
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }

  return (
    <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-md">
      <div className="mx-auto grid w-full max-w-[1400px] grid-cols-[1fr_auto] items-center justify-between px-3 min-[360px]:px-4 min-[500px]:flex min-[500px]:h-16 sm:px-6 md:h-20 md:px-10 xl:px-8 2xl:px-16">
        <Logo className="justify-self-start whitespace-nowrap max-[360px]:[&>span>span:first-child]:text-base min-[500px]:shrink-0" />

        <nav className="hidden items-center gap-1 text-sm xl:ml-4 xl:flex 2xl:ml-16">
          {navigation.slice(1, -1).map((item) => (
            <NavLinkFx
              key={item.href}
              href={item.href}
              label={item.label}
              placement="collapse"
              active={pathname === item.href}
              className={cn(
                "text-sm text-muted-foreground transition-colors hover:text-foreground",
                pathname === item.href && "text-foreground",
              )}
            />
          ))}
        </nav>

        <div className="contents shrink-0 items-center gap-1 min-[500px]:flex sm:gap-2">
          <div className="flex h-12 items-center justify-end min-[500px]:contents">
            <LiveViewers />
          </div>
          <div className="flex items-center pb-2 min-[500px]:contents">
            <FollowersWidget />
          </div>
          <div className="flex items-center justify-end gap-1 pb-2 min-[500px]:contents">
            <SoundToggle />
            <ThemeToggle />
            <Button asChild size="icon" variant="ghost" className="hidden rounded-full xl:inline-flex">
              <a href="/resume/PolaronMKA_Resume.pdf" download aria-label="Download résumé" title="Download résumé" onClick={() => track("resume_download")}>
                <FileDown className="size-4" />
              </a>
            </Button>
            <Button asChild size="sm" className="hidden rounded-full xl:inline-flex">
              <Link href="/contact">
                Let&apos;s Connect
                <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
            {/* Where the collapsed music player rests. The space is always reserved, so nothing in the header shifts
                when the player collapses into it or leaves it. */}
            <span id="mini-player-slot" aria-hidden className="ml-4 hidden size-[60px] shrink-0 min-[1400px]:block" />
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="xl:hidden" aria-label="Open menu">
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:max-w-sm">
                <SheetHeader>
                  <SheetTitle asChild>
                    <Logo />
                  </SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-1 px-4">
                  {navigation.map((item) => (
                    <SheetClose asChild key={item.href}>
                      <NavLinkFx
                        href={item.href}
                        label={item.label}
                        placement="inline"
                        className={cn(
                          "border-b border-border/60 py-4 text-lg",
                          pathname === item.href
                            ? "text-foreground"
                            : "text-muted-foreground",
                        )}
                      />
                    </SheetClose>
                  ))}
                </nav>
                <div className="mt-6 px-4">
                  <Button asChild className="w-full rounded-full">
                    <Link href="/resume/PolaronMKA_Resume.pdf" target="_blank" onClick={() => track("resume_download")}>
                      Download Resume
                    </Link>
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
