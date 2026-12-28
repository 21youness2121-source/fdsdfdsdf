import type { AssetRefCategory, SubLandmarkRef } from "../types/studio";

export type PackedSheetLayout = "1x1" | "1x2" | "1x3" | "2x2";

export interface PackedAssetItem {
  id: string;
  envId: string;
  name: string;
  category: AssetRefCategory;
  englishDesc: string;
  slotIndex: number;
}

export interface PackedReferenceSheetPlan {
  sheetGroupId: string;
  layout: PackedSheetLayout;
  aspectRatio: "1:1" | "9:16" | "4:3";
  itemCount: 1 | 2 | 3 | 4;
  items: PackedAssetItem[];
  promptEn: string;
}

/**
 * Dynamically groups missing side-landmarks, physical barriers, vehicles, and props
 * into optimal 1–4 item reference sheets (1x1, 1x2, 1x3, or 2x2 quad) so one image
 * generation produces multiple consistent assets ready for automatic grid slicing.
 */
export function packAssetsIntoDynamicSheets(
  entries: Array<{ envId: string; subLandmark: SubLandmarkRef }>,
  styleCueEn = "Clean modern Korean manhwa / webtoon cel-shaded ink art style",
): PackedReferenceSheetPlan[] {
  if (!entries.length) return [];

  // Prefer grouping similar scale items together; max 4 per sheet
  const normalized = entries.map((e) => ({
    envId: e.envId,
    id: e.subLandmark.id,
    name: e.subLandmark.name,
    category: (e.subLandmark.category || "side-landmark") as AssetRefCategory,
    englishDesc: (
      e.subLandmark.englishDesc ||
      e.subLandmark.descriptionEn ||
      `Clean architectural or prop reference study of ${e.subLandmark.name}, ZERO people, ZERO text`
    ).trim(),
  }));

  const plans: PackedReferenceSheetPlan[] = [];
  for (let i = 0; i < normalized.length; i += 4) {
    const chunk = normalized.slice(i, i + 4);
    const count = Math.min(4, Math.max(1, chunk.length)) as 1 | 2 | 3 | 4;
    const layout: PackedSheetLayout =
      count === 1 ? "1x1" : count === 2 ? "1x2" : count === 3 ? "1x3" : "2x2";
    const aspectRatio: PackedReferenceSheetPlan["aspectRatio"] =
      count === 4 ? "1:1" : count === 1 ? "4:3" : "9:16";
    const sheetGroupId = `sheet-${Date.now().toString(36)}-${Math.floor(i / 4) + 1}`;

    const items: PackedAssetItem[] = chunk.map((it, slotIndex) => ({
      ...it,
      slotIndex,
    }));

    const layoutHeader =
      layout === "1x1"
        ? "SINGLE CLEAN REFERENCE FRAME."
        : layout === "1x2"
          ? "VERTICAL 2-PANEL REFERENCE SHEET (top and bottom halves) separated by a crisp thick pure solid #FFFFFF white horizontal divider band (at least 4% height)."
          : layout === "1x3"
            ? "VERTICAL 3-PANEL REFERENCE SHEET (top, middle, bottom thirds) separated by crisp thick pure solid #FFFFFF white horizontal divider bands (at least 4% height each)."
            : "STRICT 2x2 QUAD GRID REFERENCE SHEET (4 equal quadrants: top-left, top-right, bottom-left, bottom-right) separated by crisp thick pure solid #FFFFFF white horizontal AND vertical cross divider bands (at least 4% thickness).";

    const slotDescriptions = items
      .map((it, idx) => {
        const slotName =
          layout === "1x1"
            ? "FRAME"
            : layout === "1x2"
              ? idx === 0
                ? "TOP PANEL"
                : "BOTTOM PANEL"
              : layout === "1x3"
                ? idx === 0
                  ? "TOP PANEL"
                  : idx === 1
                    ? "MIDDLE PANEL"
                    : "BOTTOM PANEL"
                : ["TOP-LEFT QUADRANT", "TOP-RIGHT QUADRANT", "BOTTOM-LEFT QUADRANT", "BOTTOM-RIGHT QUADRANT"][idx];
        return `${slotName}: ${it.englishDesc}`;
      })
      .join("\n");

    const promptEn = [
      styleCueEn,
      layoutHeader,
      slotDescriptions,
      "Consistent color palette and crisp linework across every panel. ZERO people, ZERO characters, ZERO text, ZERO labels, ZERO numbers, ZERO watermarks, ZERO speech bubbles.",
    ].join("\n\n");

    plans.push({
      sheetGroupId,
      layout,
      aspectRatio,
      itemCount: count,
      items,
      promptEn,
    });
  }

  return plans;
}
