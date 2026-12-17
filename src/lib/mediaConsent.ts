import type { Event } from "@/types";

export const DEFAULT_MEDIA_CONSENT_TEXT =
  "בפעילות יצולמו תמונות, וייתכן שהן יפורסמו בערוצי המדיה המפורטים למעלה. נבקש לדעת אם אתם מאשרים פרסום של תמונות שבהן מופיע/ה ילדכם/ילדתכם.";

export const MEDIA_APPROVE_LABEL = "אני מאשר/ת פרסום תמונות של ילדי במדיה המפורטת";
export const MEDIA_DECLINE_LABEL = "אני לא מאשר/ת פרסום תמונות של ילדי";

export function isMediaEvent(event: Pick<Event, "consent_type"> | null | undefined): boolean {
  return event?.consent_type === "media";
}
