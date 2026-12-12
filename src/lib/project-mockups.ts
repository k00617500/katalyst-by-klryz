import { readdir } from "node:fs/promises";
import { join } from "node:path";

export const MOCKUP_DEVICES = ["desktop", "tablet", "mobile"] as const;
export const MOCKUP_THEMES = ["light", "dark"] as const;
export type MockupDevice = (typeof MOCKUP_DEVICES)[number];
export type MockupTheme = (typeof MOCKUP_THEMES)[number];

export type MockupSlide = { src: string; label: string };
export type ProjectMockups = Partial<Record<MockupDevice, Partial<Record<MockupTheme, MockupSlide[]>>>>;

const IMAGE_FILE = /\.(webp|png|jpe?g|avif)$/i;

/** "02-Owner-TripleM-Billing.webp" -> "Owner TripleM Billing". */
function labelFromFile(file: string) {
  return file
    .replace(/\.[^.]+$/, "")
    .replace(/^\d+[-_ ]*/, "")
    .replace(/[-_]+/g, " ")
    .trim();
}

async function listImages(dir: string) {
  try {
    const files = await readdir(dir);
    return files.filter((file) => IMAGE_FILE.test(file)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

/**
 * Reads public/images/projects/<slug>/mockups/<desktop|tablet|mobile>/<light|dark>/* so adding a screen to a project is
 * just dropping an image into the right folder. Files are ordered by name (a leading number sorts them), and the
 * caption comes from the rest of the file name. Returns null when the project has no mockups.
 */
export async function getProjectMockups(slug: string): Promise<ProjectMockups | null> {
  const base = join(process.cwd(), "public", "images", "projects", slug, "mockups");
  const result: ProjectMockups = {};
  let found = false;

  for (const device of MOCKUP_DEVICES) {
    for (const theme of MOCKUP_THEMES) {
      const files = await listImages(join(base, device, theme));
      if (files.length === 0) continue;
      found = true;
      (result[device] ??= {})[theme] = files.map((file) => ({
        src: `/images/projects/${slug}/mockups/${device}/${theme}/${encodeURIComponent(file)}`,
        label: labelFromFile(file),
      }));
    }
  }

  return found ? result : null;
}
