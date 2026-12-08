"use client";

import dynamic from "next/dynamic";

export const PersonalShelf = dynamic(() => import("./personal-shelf").then((mod) => mod.PersonalShelf), {
  ssr: false,
  loading: () => <div className="mx-auto h-[calc(100svh-7rem)] max-h-[860px] min-h-[380px] w-full max-w-6xl rounded-3xl border border-border/60 bg-muted/30" />,
});
