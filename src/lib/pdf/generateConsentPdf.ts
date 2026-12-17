import { PDFDocument, rgb, RGB } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { drawRTLLine, drawRTLParagraph, wrapRTLParagraph } from "./rtlText";
import { splitHealthClauses } from "@/lib/healthDeclaration";
import { regularFontBase64 } from "./fonts/regularFontBase64";
import { boldFontBase64 } from "./fonts/boldFontBase64";
import type { Event, Child, ParentFormInput } from "@/types";
import { MEDIA_APPROVE_LABEL, MEDIA_DECLINE_LABEL } from "@/lib/mediaConsent";

// ============================================================
// Brand colors (mirrors the CSS tokens in globals.css) expressed as
// pdf-lib RGB (0–1 range) since pdf-lib doesn't read hex strings.
// ============================================================
export const hex = (h: string): RGB => {
  const n = parseInt(h.replace("#", ""), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

export const COLOR = {
  pine: hex("#2F5233"),
  pineDark: hex("#1C2B1E"),
  amber: hex("#D98A3D"),
  sage: hex("#A8BFA0"),
  sageLight: hex("#E4ECE0"),
  line: hex("#DCD3BE"),
  white: rgb(1, 1, 1),
  clay: hex("#C4694F"),
};

export const PAGE_W = 595.28; // A4 portrait, points
export const PAGE_H = 841.89;
export const MARGIN = 50;
const RIGHT = PAGE_W - MARGIN;
const LEFT = MARGIN;

let fontRegularBytesCache: Uint8Array | null = null;
let fontBoldBytesCache: Uint8Array | null = null;

export function loadFontBytes(): { regular: Uint8Array; bold: Uint8Array } {
  if (fontRegularBytesCache && fontBoldBytesCache) {
    return { regular: fontRegularBytesCache, bold: fontBoldBytesCache };
  }
  // Fonts are embedded as base64 strings at build time (see ./fonts/) rather
  // than read from public/ on disk at runtime. Serverless deployment targets
  // (Netlify Functions, etc.) don't reliably expose the original public/
  // directory layout relative to process.cwd() inside the bundled function,
  // so filesystem reads silently failed there. Embedding sidesteps that.
  fontRegularBytesCache = Uint8Array.from(Buffer.from(regularFontBase64, "base64"));
  fontBoldBytesCache = Uint8Array.from(Buffer.from(boldFontBase64, "base64"));
  return { regular: fontRegularBytesCache, bold: fontBoldBytesCache };
}

function formatDateHebrew(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export function formatDateTimeHebrew(date: Date): string {
  // Always Israel time: serverless runtimes run in UTC, which would print the
  // signing time 2-3 hours early.
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jerusalem",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}.${get("month")}.${get("year")}, ${get("hour")}:${get("minute")}`;
}

interface GenerateConsentPdfParams {
  event: Event;
  child: Child;
  form: ParentFormInput;
  submittedAt: Date;
}

/**
 * Generates the final, "stamped" consent PDF: a single A4 page styled like
 * an official kindergarten form, with the event/child/parent details,
 * the consent declaration text, rendered checkboxes reflecting the
 * parent's actual choices, free-text notes, and the parent's hand-drawn
 * signature image embedded into a signature box — plus a timestamp.
 *
 * Returns the raw PDF bytes, ready to upload to storage.
 */
export async function generateConsentPdf(params: GenerateConsentPdfParams): Promise<Uint8Array> {
  const { event, child, form, submittedAt } = params;
  const isMedia = event.consent_type === "media";

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const { regular, bold } = loadFontBytes();
  const font = await pdfDoc.embedFont(regular, { subset: true });
  const fontBold = await pdfDoc.embedFont(bold, { subset: true });

  pdfDoc.setTitle(`${isMedia ? "אישור פרסום תמונות" : "טופס הסכמה"} - ${child.full_name} - ${event.title}`);
  pdfDoc.setLanguage("he");

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 130;

  // Starts a new page when the next block would run past the bottom margin.
  const ensureSpace = (needed: number) => {
    if (y - needed < 75) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 60;
    }
  };

  // ---------------------------------------------------------
  // Header band
  // ---------------------------------------------------------
  page.drawRectangle({ x: 0, y: PAGE_H - 90, width: PAGE_W, height: 90, color: COLOR.pine });
  drawRTLLine(page, "גן אצטרובל", {
    rightX: RIGHT, y: PAGE_H - 45, size: 26, font: fontBold, color: COLOR.white,
  });
  drawRTLLine(page, isMedia ? "אישור הורים לפרסום תמונות במדיה" : "טופס הסכמת הורים", {
    rightX: RIGHT, y: PAGE_H - 70, size: 13, font, color: rgb(0.9, 0.93, 0.88),
  });

  // ---------------------------------------------------------
  // Event details
  // ---------------------------------------------------------
  drawRTLLine(page, "פרטי האירוע", { rightX: RIGHT, y, size: 14, font: fontBold, color: COLOR.pine });
  y -= 22;
  y -= drawRTLParagraph(page, event.title, {
    rightX: RIGHT, leftX: LEFT, y, size: 12, font, color: COLOR.pineDark, lineHeight: 16,
  }) * 16 + 2;
  drawRTLLine(page, `תאריך: ${formatDateHebrew(event.event_date)}`, {
    rightX: RIGHT, y, size: 11, font, color: COLOR.pineDark,
  });
  y -= 18;

  if (event.description) {
    y -= drawRTLParagraph(page, event.description, {
      rightX: RIGHT, leftX: LEFT, y, size: 10.5, font, color: COLOR.pineDark, lineHeight: 15,
    }) * 15;
  }

  if (isMedia && event.media_outlets?.trim()) {
    y -= 8;
    drawRTLLine(page, "איפה יפורסמו התמונות:", { rightX: RIGHT, y, size: 11, font: fontBold, color: COLOR.pineDark });
    y -= 18;
    y -= drawRTLParagraph(page, event.media_outlets.trim(), {
      rightX: RIGHT, leftX: LEFT, y, size: 10.5, font, color: COLOR.pineDark, lineHeight: 15,
    }) * 15;
  }

  y -= 14;
  page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness: 1, color: COLOR.line });
  y -= 28;

  // ---------------------------------------------------------
  // Child & parent details
  // ---------------------------------------------------------
  drawRTLLine(page, "פרטי הילד וההורה", { rightX: RIGHT, y, size: 14, font: fontBold, color: COLOR.pine });
  y -= 24;

  const detailRow = (label: string, value: string) => {
    drawRTLLine(page, label, { rightX: RIGHT, y, size: 11, font: fontBold, color: COLOR.pineDark });
    drawRTLLine(page, value, { rightX: RIGHT - 130, y, size: 11, font, color: COLOR.pineDark });
    y -= 20;
  };

  detailRow("שם הילד/ה:", child.full_name);
  if (child.class_name) detailRow("כיתה:", child.class_name);
  detailRow("שם ההורה החותם/ת:", form.parentFullName);
  detailRow("טלפון:", form.parentPhone);
  if (form.parentIdNumber) detailRow("מספר תעודת זהות:", form.parentIdNumber);

  y -= 10;
  page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness: 1, color: COLOR.line });
  y -= 28;

  // ---------------------------------------------------------
  // Consent declaration text
  // ---------------------------------------------------------
  drawRTLLine(page, isMedia ? "אישור פרסום תמונות" : "הצהרת הסכמה", { rightX: RIGHT, y, size: 14, font: fontBold, color: COLOR.pine });
  y -= 22;
  const consentLines = drawRTLParagraph(page, event.consent_text, {
    rightX: RIGHT, leftX: LEFT, y, size: 11, font, color: COLOR.pineDark, lineHeight: 16,
  });
  y -= consentLines * 16 + 14;

  // ---------------------------------------------------------
  // Checkboxes — rendered to actually reflect what the parent checked
  // ---------------------------------------------------------
  const drawCheckbox = (checked: boolean, x: number, yPos: number) => {
    const size = 14;
    page.drawRectangle({
      x, y: yPos, width: size, height: size,
      borderColor: COLOR.pine, borderWidth: 1.3,
      color: checked ? COLOR.pine : COLOR.white,
    });
    if (checked) {
      page.drawLine({ start: { x: x + 3, y: yPos + 7 }, end: { x: x + 6, y: yPos + 3 }, thickness: 1.5, color: COLOR.white });
      page.drawLine({ start: { x: x + 6, y: yPos + 3 }, end: { x: x + 11.5, y: yPos + 11 }, thickness: 1.5, color: COLOR.white });
    }
  };

  const checkboxRow = (checked: boolean, label: string) => {
    const boxX = RIGHT - 14;
    const linesNeeded = drawRTLParagraph(page, label, {
      rightX: boxX - 10, leftX: LEFT, y, size: 10.5, font, color: COLOR.pineDark, lineHeight: 14,
    });
    drawCheckbox(checked, boxX, y - 2);
    y -= linesNeeded * 14 + 10;
  };

  if (isMedia) {
    checkboxRow(form.photoConsentChecked === true, MEDIA_APPROVE_LABEL);
    checkboxRow(form.photoConsentChecked === false, MEDIA_DECLINE_LABEL);
  }

  if (!isMedia && event.requires_health_declaration) {
    const clauses = splitHealthClauses(event.health_declaration_text);
    const medical = form.healthNotes?.trim() || "לא דווחו פרטים רפואיים.";
    const medLines = wrapRTLParagraph(medical, RIGHT - LEFT, 10.5, font).length;
    ensureSpace(22 + 40 + medLines * 14 + 40);

    drawRTLLine(page, "הצהרה בריאותית", { rightX: RIGHT, y, size: 14, font: fontBold, color: COLOR.pine });
    y -= 24;
    clauses.forEach((clause, i) => {
      const lines = wrapRTLParagraph(clause, RIGHT - 14 - 10 - LEFT, 10.5, font).length;
      ensureSpace(lines * 14 + 10);
      checkboxRow(form.healthDeclarationChecked, clause);
      if (i === 0) {
        ensureSpace(18 + medLines * 14 + 20);
        drawRTLLine(page, "פרטים רפואיים שנמסרו:", { rightX: RIGHT, y, size: 11, font: fontBold, color: COLOR.pineDark });
        y -= 18;
        y -= drawRTLParagraph(page, medical, {
          rightX: RIGHT, leftX: LEFT, y, size: 10.5, font, color: COLOR.pineDark, lineHeight: 14,
        }) * 14 + 14;
      }
    });
    y -= 8;
  }
  if (!isMedia) {
    checkboxRow(form.generalConsentChecked, "אני מסכים/ה להשתתפות ילדי באירוע המתואר לעיל.");
    if (form.photoConsentChecked !== null) {
      checkboxRow(form.photoConsentChecked, "אני מאשר/ת צילום ילדי לצרכי תיעוד בלבד (רשות).");
    }
  }

  y -= 6;
  page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness: 1, color: COLOR.line });
  y -= 28;

  // ---------------------------------------------------------
  // Free-text notes
  // ---------------------------------------------------------
  ensureSpace(80);
  drawRTLLine(page, "הערות נוספות מההורה:", { rightX: RIGHT, y, size: 11, font: fontBold, color: COLOR.pineDark });
  y -= 18;
  const notesText = form.notes?.trim() ? form.notes.trim() : "אין הערות נוספות.";
  const notesLines = drawRTLParagraph(page, notesText, {
    rightX: RIGHT, leftX: LEFT, y, size: 10.5, font, color: COLOR.pineDark, lineHeight: 14,
  });
  y -= notesLines * 14 + 24;

  // ---------------------------------------------------------
  // Signature block — embeds the parent's hand-drawn signature image
  // ---------------------------------------------------------
  ensureSpace(190);
  page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness: 1, color: COLOR.line });
  y -= 26;
  drawRTLLine(page, "חתימת ההורה", { rightX: RIGHT, y, size: 12, font: fontBold, color: COLOR.pine });
  y -= 10;

  const sigBoxHeight = 90;
  const sigBoxY = y - sigBoxHeight;
  page.drawRectangle({
    x: LEFT, y: sigBoxY, width: RIGHT - LEFT, height: sigBoxHeight,
    borderColor: COLOR.sage, borderWidth: 1,
  });

  // Embed the signature PNG (base64 data URL from the canvas) into the box,
  // preserving aspect ratio and centering it within the box with padding.
  if (form.signatureDataUrl) {
    const base64 = form.signatureDataUrl.split(",")[1] ?? form.signatureDataUrl;
    const sigImageBytes = Uint8Array.from(Buffer.from(base64, "base64"));
    const sigImage = await pdfDoc.embedPng(sigImageBytes);

    const padding = 12;
    const maxW = RIGHT - LEFT - padding * 2;
    const maxH = sigBoxHeight - padding * 2;
    const scale = Math.min(maxW / sigImage.width, maxH / sigImage.height, 1);
    const drawW = sigImage.width * scale;
    const drawH = sigImage.height * scale;

    page.drawImage(sigImage, {
      x: LEFT + (RIGHT - LEFT - drawW) / 2,
      y: sigBoxY + (sigBoxHeight - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  y = sigBoxY - 22;
  drawRTLLine(page, `תאריך ושעת חתימה: ${formatDateTimeHebrew(submittedAt)}`, {
    rightX: RIGHT, y, size: 9.5, font, color: COLOR.pineDark,
  });

  // ---------------------------------------------------------
  // Footer
  // ---------------------------------------------------------
  const footerY = 45;
  for (const p of pdfDoc.getPages()) {
    p.drawLine({ start: { x: LEFT, y: footerY + 12 }, end: { x: RIGHT, y: footerY + 12 }, thickness: 0.5, color: COLOR.line });
    drawRTLLine(p, "מסמך זה הופק אוטומטית במערכת טפסי ההסכמה הדיגיטליים של גן אצטרובל", {
      rightX: RIGHT, y: footerY, size: 8, font, color: COLOR.sage,
    });
  }

  const bytes = await pdfDoc.save();
  return bytes;
}
