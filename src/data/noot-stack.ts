import {
  SiTypescript, SiNextdotjs, SiReact, SiTailwindcss, SiShadcnui, SiFramer, SiThreedotjs, SiMaplibre,
  SiSupabase, SiPostgresql, SiSqlite, SiZod, SiCapacitor, SiAndroid, SiSwift, SiFirebase,
  SiGooglegemini, SiOllama, SiMediapipe, SiPython, SiFastapi, SiOpencv, SiPaddlepaddle, SiVercel,
} from "react-icons/si";
import type { ToolkitItem } from "@/data/toolkit";

/** Noot's stack, in the order shown on the Projects page: web, data, mobile, AI, hosting. */
export const nootStack: ToolkitItem[] = [
  { name: "TypeScript", icon: SiTypescript, color: "#3178C6" },
  { name: "Next.js", icon: SiNextdotjs, color: "adaptive" },
  { name: "React", icon: SiReact, color: "#61DAFB" },
  { name: "Tailwind CSS", icon: SiTailwindcss, color: "#38BDF8" },
  { name: "shadcn/ui", icon: SiShadcnui, color: "adaptive" },
  { name: "Motion", icon: SiFramer, color: "#0055FF" },
  { name: "Three.js", icon: SiThreedotjs, color: "adaptive" },
  { name: "MapLibre GL", icon: SiMaplibre, color: "#5A7FE0" },
  { name: "Supabase", icon: SiSupabase, color: "#3ECF8E" },
  { name: "PostgreSQL", icon: SiPostgresql, color: "#4169E1" },
  { name: "SQLite", icon: SiSqlite, color: "#2F8BC9" },
  { name: "Zod", icon: SiZod, color: "#408AFF" },
  { name: "Capacitor", icon: SiCapacitor, color: "#119EFF" },
  { name: "Android", icon: SiAndroid, color: "#3DDC84" },
  { name: "Swift", icon: SiSwift, color: "#F05138" },
  { name: "Firebase", icon: SiFirebase, color: "#DD2C00" },
  { name: "Google Gemini", icon: SiGooglegemini, color: "#8E75B2" },
  { name: "Ollama", icon: SiOllama, color: "adaptive" },
  { name: "MediaPipe", icon: SiMediapipe, color: "#0097A7" },
  { name: "Python", icon: SiPython, color: "#3776AB" },
  { name: "FastAPI", icon: SiFastapi, color: "#009688" },
  { name: "OpenCV", icon: SiOpencv, color: "#7A6CF0" },
  { name: "PaddlePaddle", icon: SiPaddlepaddle, color: "#2F6BFF" },
  { name: "Vercel", icon: SiVercel, color: "adaptive" },
];
