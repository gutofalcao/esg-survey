import { supabase } from "@/integrations/supabase/client";

export const ORG_LOGO_BUCKET = "org-logos";

export interface LoadedLogo {
  dataUrl: string; // sempre PNG, compatível com jsPDF
  width: number;
  height: number;
}

/** Ajusta (w,h) dentro de uma caixa preservando a proporção. */
export function fitInBox(w: number, h: number, maxW: number, maxH: number): { w: number; h: number } {
  if (!w || !h) return { w: maxW, h: maxH };
  const scale = Math.min(maxW / w, maxH / h);
  return { w: w * scale, h: h * scale };
}

const cache = new Map<string, LoadedLogo>();

export async function loadOrgLogo(path: string | null | undefined): Promise<LoadedLogo | null> {
  if (!path) return null;
  const hit = cache.get(path);
  if (hit) return hit;
  try {
    const { data, error } = await supabase.storage.from(ORG_LOGO_BUCKET).download(path);
    if (error || !data) return null;
    const objectUrl = URL.createObjectURL(data);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objectUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0);
      const logo = { dataUrl: canvas.toDataURL("image/png"), width: img.naturalWidth, height: img.naturalHeight };
      cache.set(path, logo);
      return logo;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}
