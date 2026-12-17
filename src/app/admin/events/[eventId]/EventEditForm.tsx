"use client";

import { useState, useEffect, useRef } from "react";
import { Card, Field, Input, Textarea, CheckboxRow } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { updateEventAction, deleteEventAction } from "../actions";
import type { Event } from "@/types";
import { Trash2, Check } from "lucide-react";
import { DEFAULT_HEALTH_DECLARATION_TEXT } from "@/lib/healthDeclaration";
import { ConsentFileUploader } from "@/components/ConsentFileUploader";

export function EventEditForm({ event }: { event: Event }) {
  const isMedia = event.consent_type === "media";
  const [requiresHealth, setRequiresHealth] = useState(event.requires_health_declaration);
  const [isActive, setIsActive] = useState(event.is_active);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const consentTextRef = useRef<HTMLTextAreaElement>(null);

  function handleExtractedText(text: string) {
    if (consentTextRef.current) {
      consentTextRef.current.value = text;
      // Trigger React re-render for controlled components if needed
      consentTextRef.current.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  // Auto-hide the "saved" checkmark a few seconds after it appears.
  useEffect(() => {
    if (!showSaved) return;
    const timer = setTimeout(() => setShowSaved(false), 3000);
    return () => clearTimeout(timer);
  }, [showSaved]);

  async function handleSubmit(formData: FormData) {
    setIsSubmitting(true);
    setError(null);
    const result = await updateEventAction(event.id, formData);
    if (result?.error) {
      setError(result.error);
    } else {
      setShowSaved(true);
    }
    setIsSubmitting(false);
  }

  return (
    <Card className="p-5">
      <form action={handleSubmit} className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium text-pine-dark">
            {isMedia ? "פרטי אישור הפרסום במדיה" : "פרטי האירוע"}
          </h2>
          <CheckboxRow id="is_active" checked={isActive} onChange={setIsActive}>
            אירוע פעיל (גלוי להורים)
          </CheckboxRow>
        </div>
        <input type="hidden" name="is_active" value={isActive ? "on" : "off"} />

        <Field label={isMedia ? "שם הפעילות" : "שם האירוע"} required>
          <Input name="title" defaultValue={event.title} required />
        </Field>
        <Field label={isMedia ? "תאריך הפעילות" : "תאריך האירוע"}>
          <Input type="date" name="event_date" defaultValue={event.event_date ?? ""} dir="ltr" />
        </Field>
        {isMedia && (
          <Field label="באיזו מדיה יפורסמו התמונות (יוצג להורים)" required>
            <Textarea
              name="media_outlets"
              defaultValue={event.media_outlets ?? ""}
              required
              className="min-h-[90px]"
            />
          </Field>
        )}
        <Field label={isMedia ? "פרטים נוספים על הפעילות (רשות)" : "תיאור האירוע"}>
          <Textarea name="description" defaultValue={event.description ?? ""} />
        </Field>
        {!isMedia && (
        <Field label="מה להביא (יוצג להורים בחלון נפרד)">
          <Textarea
            name="what_to_bring"
            defaultValue={event.what_to_bring ?? ""}
            placeholder={"כל שורה תוצג בשורה נפרדת, לדוגמה:\nכובע ובקבוק מים\nנעליים סגורות\nארוחת בוקר"}
            className="min-h-[100px]"
          />
        </Field>
        )}
        <Field label={isMedia ? "הסבר להורים לפני הבחירה" : "טקסט הצהרת ההסכמה"} required>
          <Textarea
            ref={consentTextRef}
            name="consent_text"
            defaultValue={event.consent_text}
            className="min-h-[110px]"
          />
          <div className="mt-2">
            <p className="text-xs text-pine-dark/50 mb-1.5">
              או ייבוא אוטומטי מקובץ:
            </p>
            <ConsentFileUploader onTextExtracted={handleExtractedText} />
          </div>
        </Field>
        {!isMedia && (
        <CheckboxRow
          id="requires_health_declaration"
          checked={requiresHealth}
          onChange={setRequiresHealth}
        >
          דרוש אישור הצהרה בריאותית נפרדת בטופס
        </CheckboxRow>
        )}
        <input type="hidden" name="requires_health_declaration" value={requiresHealth && !isMedia ? "on" : "off"} />
        {requiresHealth && !isMedia && (
          <Field label="סעיפי ההצהרה הבריאותית (כל שורה היא סעיף נפרד עם תיבת סימון)">
            <Textarea
              name="health_declaration_text"
              defaultValue={event.health_declaration_text ?? DEFAULT_HEALTH_DECLARATION_TEXT}
              className="min-h-[150px]"
            />
          </Field>
        )}

        {error && (
          <div className="rounded-xl border border-clay bg-clay/10 px-4 py-3 text-sm text-clay">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <Button type="submit" disabled={isSubmitting} className="flex items-center gap-2">
            {showSaved && <Check className="h-4 w-4" />}
            {isSubmitting ? "שומר..." : "שמירת שינויים"}
          </Button>

          {confirmingDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-clay">למחוק לצמיתות?</span>
              <Button
                type="button"
                variant="danger"
                size="md"
                onClick={() => deleteEventAction(event.id)}
              >
                כן, מחק
              </Button>
              <Button type="button" variant="ghost" size="md" onClick={() => setConfirmingDelete(false)}>
                ביטול
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="flex items-center gap-1.5 text-sm text-clay hover:text-clay/80 transition-colors px-2"
            >
              <Trash2 className="h-4 w-4" />
              {isMedia ? "מחיקת אישור הפרסום" : "מחיקת אירוע"}
            </button>
          )}
        </div>
      </form>
    </Card>
  );
}
