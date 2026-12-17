"use client";

import { useState, useRef, useEffect } from "react";
import { DEFAULT_HEALTH_DECLARATION_TEXT } from "@/lib/healthDeclaration";
import { ConsentFileUploader } from "@/components/ConsentFileUploader";
import { Card, Field, Input, Textarea, CheckboxRow } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { createEventAction } from "../actions";
import Link from "next/link";
import { ArrowRight, Camera, CalendarCheck } from "lucide-react";
import { DEFAULT_MEDIA_CONSENT_TEXT } from "@/lib/mediaConsent";

const DEFAULT_CONSENT_TEXT =
  "אני מאשר/ת את השתתפות ילדי באירוע המתואר לעיל ומצהיר/ה כי כל הפרטים הרפואיים שמסרתי נכונים ומדויקים. ידוע לי כי הצוות יפעל בהתאם למידע שנמסר.";

export default function NewEventPage() {
  const [requiresHealth, setRequiresHealth] = useState(true);
  const [consentType, setConsentType] = useState<"participation" | "media">("participation");
  const isMedia = consentType === "media";

  // The dashboard links here with ?type=media for a photo publication consent.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("type") === "media") setConsentType("media");
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const consentTextRef = useRef<HTMLTextAreaElement>(null);

  async function handleSubmit(formData: FormData) {
    setIsSubmitting(true);
    setError(null);
    const result = await createEventAction(formData);
    if (result?.error) {
      setError(result.error);
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 max-w-xl">
      <Link
        href="/admin/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-pine hover:text-amber-dark transition-colors"
      >
        <ArrowRight className="h-4 w-4" />
        חזרה לרשימת האירועים
      </Link>

      <h2 className="text-xl font-display text-pine">
        {isMedia ? "אישור חדש לפרסום תמונות במדיה" : "אירוע חדש"}
      </h2>

      <div className="grid grid-cols-2 gap-3">
        {([
          { value: "participation", label: "אישור השתתפות באירוע", Icon: CalendarCheck },
          { value: "media", label: "אישור פרסום תמונות במדיה", Icon: Camera },
        ] as const).map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => setConsentType(value)}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm transition-colors ${
              consentType === value
                ? "border-pine bg-sage-light text-pine font-medium"
                : "border-line bg-card text-pine-dark/70 hover:border-amber"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </button>
        ))}
      </div>

      <form action={handleSubmit} className="flex flex-col gap-5">
        <input type="hidden" name="consent_type" value={consentType} />
        <Card className="p-5 flex flex-col gap-4">
          <Field label={isMedia ? "שם הפעילות" : "שם האירוע"} required>
            <Input
              name="title"
              placeholder={isMedia ? "לדוגמה: פעילות חנוכה עם העירייה" : "לדוגמה: יום הולדת קבוצתי - כיתת פרחים"}
              required
            />
          </Field>
          <Field label={isMedia ? "תאריך הפעילות" : "תאריך האירוע"} required={isMedia}>
            <Input type="date" name="event_date" dir="ltr" required={isMedia} />
          </Field>
          {isMedia && (
            <Field label="באיזו מדיה יפורסמו התמונות (יוצג להורים)" required>
              <Textarea
                name="media_outlets"
                required
                placeholder={"לדוגמה:\nעמוד הפייסבוק והאינסטגרם של עיריית רמת גן\nאתר העירייה"}
                className="min-h-[90px]"
              />
            </Field>
          )}
          <Field label={isMedia ? "פרטים נוספים על הפעילות (רשות)" : "תיאור האירוע"}>
            <Textarea name="description" placeholder="פרטים נוספים שיוצגו להורים..." />
          </Field>
          {!isMedia && (
            <Field label="מה להביא (יוצג להורים בחלון נפרד)">
              <Textarea
                name="what_to_bring"
                placeholder={"כל שורה תוצג בשורה נפרדת, לדוגמה:\nכובע ובקבוק מים\nנעליים סגורות\nארוחת בוקר"}
                className="min-h-[100px]"
              />
            </Field>
          )}
        </Card>

        <Card className="p-5 flex flex-col gap-4">
          <Field label={isMedia ? "הסבר להורים לפני הבחירה" : "טקסט הצהרת ההסכמה"} required>
            <Textarea
              key={consentType}
              ref={consentTextRef}
              name="consent_text"
              defaultValue={isMedia ? DEFAULT_MEDIA_CONSENT_TEXT : DEFAULT_CONSENT_TEXT}
              className="min-h-[110px]"
            />
            <div className="mt-2">
              <p className="text-xs text-pine-dark/50 mb-1.5">
                או העלאת קובץ אישור מוכן (Word / PDF):
              </p>
              <ConsentFileUploader
                onTextExtracted={(text) => {
                  if (consentTextRef.current) consentTextRef.current.value = text;
                }}
              />
            </div>
          </Field>
          {isMedia && (
            <p className="text-sm text-pine-dark/70 leading-relaxed">
              ההורים יבחרו &quot;מאשר/ת פרסום&quot; או &quot;לא מאשר/ת פרסום&quot; ויחתמו. בדף הפעילות תראי לכל ילד/ה מי אישר, מי לא אישר ומי עוד לא ענה.
            </p>
          )}
          {!isMedia && (
          <CheckboxRow
            id="requires_health_declaration"
            checked={requiresHealth}
            onChange={setRequiresHealth}
          >
            דרוש אישור הצהרה בריאותית נפרדת בטופס (מומלץ לאירועי פעילות גופנית/אוכל)
          </CheckboxRow>
          )}
          {/* mirror the controlled checkbox into a plain field the server action can read reliably */}
          <input type="hidden" name="requires_health_declaration" value={requiresHealth && !isMedia ? "on" : "off"} />
          {requiresHealth && !isMedia && (
            <Field label="סעיפי ההצהרה הבריאותית (כל שורה היא סעיף נפרד עם תיבת סימון)">
              <Textarea
                name="health_declaration_text"
                defaultValue={DEFAULT_HEALTH_DECLARATION_TEXT}
                className="min-h-[150px]"
              />
            </Field>
          )}
        </Card>

        {error && (
          <div className="rounded-xl border border-clay bg-clay/10 px-4 py-3 text-sm text-clay">
            {error}
          </div>
        )}

        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? "יוצר..." : isMedia ? "יצירת אישור הפרסום" : "יצירת האירוע"}
        </Button>
      </form>
    </div>
  );
}
