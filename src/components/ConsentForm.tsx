"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Card, Field, Input, Textarea, CheckboxRow } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { SignaturePad, SignaturePadHandle } from "@/components/SignaturePad";
import type { Event, Child } from "@/types";
import { Loader2 } from "lucide-react";
import {
  splitHealthClauses,
  HEALTH_NOTES_LABEL,
  HEALTH_NOTES_MAX_LENGTH,
} from "@/lib/healthDeclaration";
import { MEDIA_APPROVE_LABEL, MEDIA_DECLINE_LABEL } from "@/lib/mediaConsent";

export interface ConsentFormInitialValues {
  parent_full_name: string;
  parent_phone: string;
  parent_id_number: string | null;
  notes: string | null;
  health_notes: string | null;
  photo_consent_checked: boolean | null;
}

interface ConsentFormProps {
  event: Event;
  child: Child;
  /** Edit mode: previous answers plus the phone number that verified the parent. */
  editing?: { initial: ConsentFormInitialValues; verifyPhone: string };
}

interface FormErrors {
  parentFullName?: string;
  parentPhone?: string;
  healthDeclaration?: string;
  generalConsent?: string;
  mediaChoice?: string;
  signature?: string;
}

export function ConsentForm({ event, child, editing }: ConsentFormProps) {
  const router = useRouter();
  const sigPadRef = useRef<SignaturePadHandle>(null);

  const [parentFullName, setParentFullName] = useState(editing?.initial.parent_full_name ?? "");
  const [parentPhone, setParentPhone] = useState(editing?.initial.parent_phone ?? "");
  const [parentIdNumber, setParentIdNumber] = useState(editing?.initial.parent_id_number ?? "");
  const [notes, setNotes] = useState(editing?.initial.notes ?? "");
  const healthClauses = event.requires_health_declaration
    ? splitHealthClauses(event.health_declaration_text)
    : [];
  const [healthClausesChecked, setHealthClausesChecked] = useState<boolean[]>(() =>
    healthClauses.map(() => false)
  );
  const healthDeclarationChecked =
    healthClauses.length > 0 && healthClausesChecked.every(Boolean);
  const [healthNotes, setHealthNotes] = useState(editing?.initial.health_notes ?? "");
  const [generalConsentChecked, setGeneralConsentChecked] = useState(false);
  const [photoConsentChecked, setPhotoConsentChecked] = useState(editing?.initial.photo_consent_checked ?? false);
  // Media publication consent: the parent must actively pick approve or not approve.
  const isMedia = event.consent_type === "media";
  const [mediaChoice, setMediaChoice] = useState<boolean | null>(
    isMedia ? (editing?.initial.photo_consent_checked ?? null) : null
  );

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validate(): boolean {
    const newErrors: FormErrors = {};
    if (!parentFullName.trim()) newErrors.parentFullName = "שדה חובה";
    if (!parentPhone.trim()) newErrors.parentPhone = "שדה חובה";
    else if (!/^0\d{8,9}$/.test(parentPhone.replace(/[-\s]/g, ""))) {
      newErrors.parentPhone = "מספר טלפון לא תקין";
    }
    if (event.requires_health_declaration && !healthDeclarationChecked) {
      newErrors.healthDeclaration = "יש לאשר כל סעיף בהצהרה הבריאותית כדי להמשיך";
    }
    if (isMedia) {
      if (mediaChoice === null) newErrors.mediaChoice = "יש לבחור אם אתם מאשרים או לא מאשרים פרסום";
    } else if (!generalConsentChecked) {
      newErrors.generalConsent = "יש לאשר את ההסכמה הכללית כדי להמשיך";
    }
    if (sigPadRef.current?.isEmpty()) {
      newErrors.signature = "יש לחתום בתחתית הטופס";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!validate()) {
      // scroll to first error for visibility on mobile
      document.getElementById("form-errors-anchor")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const signatureDataUrl = sigPadRef.current?.getSignatureDataUrl();
    if (!signatureDataUrl) {
      setErrors((prev) => ({ ...prev, signature: "יש לחתום בתחתית הטופס" }));
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/submit-consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          childId: child.id,
          editVerifyPhone: editing?.verifyPhone,
          form: {
            parentFullName,
            parentPhone,
            parentIdNumber,
            notes,
            healthDeclarationChecked: isMedia ? false : healthDeclarationChecked,
            healthNotes: isMedia ? "" : healthNotes,
            // For a media consent, "general consent" only marks that the form was completed.
            generalConsentChecked: isMedia ? true : generalConsentChecked,
            photoConsentChecked: isMedia
              ? mediaChoice
              : event.requires_health_declaration === null ? null : photoConsentChecked,
            signatureDataUrl,
          },
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setSubmitError(data.error ?? "אירעה שגיאה. נסו שוב.");
        setIsSubmitting(false);
        return;
      }

      router.push(
        `/event/${event.id}/success?child=${encodeURIComponent(child.full_name)}${editing ? "&edited=1" : ""}${isMedia ? "&type=media" : ""}`
      );
    } catch {
      setSubmitError("שגיאת תקשורת. בדקו את החיבור לאינטרנט ונסו שוב.");
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {editing && (
        <div className="rounded-xl border border-amber bg-amber/10 px-4 py-3 text-sm text-pine-dark">
          אתם עורכים טופס שהוגש בעבר. יש לאשר את הסעיפים ולחתום מחדש, והמסמך החתום יוחלף בגרסה המעודכנת.
        </div>
      )}
      <Card className="p-5">
        <h3 className="font-medium text-pine mb-4">פרטי ההורה החותם/ת</h3>
        <div className="flex flex-col gap-4">
          <Field label="שם מלא" required error={errors.parentFullName}>
            <Input
              value={parentFullName}
              onChange={(e) => setParentFullName(e.target.value)}
              placeholder="לדוגמה: דנה כהן"
            />
          </Field>
          <Field label="טלפון נייד" required error={errors.parentPhone}>
            <Input
              type="tel"
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              placeholder="050-1234567"
              dir="ltr"
            />
          </Field>
          <Field label="מספר תעודת זהות (רשות)">
            <Input
              value={parentIdNumber}
              onChange={(e) => setParentIdNumber(e.target.value)}
              placeholder="לא חובה"
              dir="ltr"
            />
          </Field>
        </div>
      </Card>

      {isMedia ? (
        <Card className="p-5">
          <h3 className="font-medium text-pine mb-3">אישור פרסום תמונות</h3>
          <p className="text-sm text-pine-dark/80 leading-relaxed mb-4 whitespace-pre-line">{event.consent_text}</p>
          <div className="flex flex-col gap-3" role="radiogroup" aria-label="אישור פרסום תמונות">
            {([
              { value: true, label: MEDIA_APPROVE_LABEL },
              { value: false, label: MEDIA_DECLINE_LABEL },
            ] as const).map(({ value, label }) => {
              const selected = mediaChoice === value;
              return (
                <label
                  key={String(value)}
                  className={`flex items-center gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                    errors.mediaChoice && mediaChoice === null
                      ? "border-clay bg-clay/5"
                      : selected
                        ? "border-pine bg-sage-light"
                        : "border-line bg-card"
                  }`}
                >
                  <input
                    type="radio"
                    name="media-choice"
                    checked={selected}
                    onChange={() => setMediaChoice(value)}
                    className="h-5 w-5 accent-[#2F5233] shrink-0"
                  />
                  <span className="text-sm text-pine-dark leading-relaxed">{label}</span>
                </label>
              );
            })}
          </div>
          {errors.mediaChoice && (
            <p id="form-errors-anchor" className="text-sm text-clay mt-3">{errors.mediaChoice}</p>
          )}
        </Card>
      ) : (
      <Card className="p-5">
        <h3 className="font-medium text-pine mb-3">הצהרת הסכמה</h3>
        <p className="text-sm text-pine-dark/80 leading-relaxed mb-4">{event.consent_text}</p>

        <div className="flex flex-col gap-3">
          <CheckboxRow
            id="general-consent"
            checked={generalConsentChecked}
            onChange={setGeneralConsentChecked}
            required
            error={!!errors.generalConsent}
          >
            אני מסכים/ה להשתתפות ילדי באירוע המתואר לעיל.
          </CheckboxRow>

          <CheckboxRow
            id="photo-consent"
            checked={photoConsentChecked}
            onChange={setPhotoConsentChecked}
          >
            אני מאשר/ת צילום ילדי לצרכי תיעוד בלבד (רשות).
          </CheckboxRow>
        </div>

        {errors.generalConsent && (
          <p id="form-errors-anchor" className="text-sm text-clay mt-3">
            יש לאשר את כל הסעיפים המסומנים בכוכבית כדי להמשיך
          </p>
        )}
      </Card>
      )}

      {!isMedia && event.requires_health_declaration && (
        <Card className="p-5">
          <h3 className="font-medium text-pine mb-3">הצהרה בריאותית</h3>
          <p className="text-sm text-pine-dark/60 mb-4">יש לאשר כל סעיף בנפרד.</p>
          <div className="flex flex-col gap-4">
            {healthClauses.map((clause, i) => (
              <div key={i} className="flex flex-col gap-4">
                <CheckboxRow
                  id={`health-clause-${i}`}
                  checked={healthClausesChecked[i] ?? false}
                  onChange={(v) =>
                    setHealthClausesChecked((prev) => prev.map((c, j) => (j === i ? v : c)))
                  }
                  required
                  error={!!errors.healthDeclaration && !healthClausesChecked[i]}
                >
                  {clause}
                </CheckboxRow>
                {i === 0 && (
                  <Field label={HEALTH_NOTES_LABEL}>
                    <Textarea
                      value={healthNotes}
                      onChange={(e) => setHealthNotes(e.target.value.slice(0, HEALTH_NOTES_MAX_LENGTH))}
                      placeholder="אם אין, אפשר להשאיר ריק"
                    />
                  </Field>
                )}
              </div>
            ))}
          </div>
          {errors.healthDeclaration && (
            <p className="text-sm text-clay mt-3">{errors.healthDeclaration}</p>
          )}
        </Card>
      )}

      <Card className="p-5">
        <Field label={isMedia ? "הערות (רשות)" : "הערות נוספות (לדוגמה: רגישויות, מידע רפואי נוסף)"}>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="אופציונלי..."
          />
        </Field>
      </Card>

      <Card className="p-5">
        <h3 className="font-medium text-pine mb-1">חתימה דיגיטלית</h3>
        <p className="text-sm text-pine-dark/60 mb-3">
          חתמו באמצעות האצבע (במסך מגע) או העכבר
        </p>
        <SignaturePad ref={sigPadRef} error={!!errors.signature} />
        {errors.signature && <p className="text-sm text-clay mt-2">{errors.signature}</p>}
      </Card>

      {submitError && (
        <div className="rounded-xl border border-clay bg-clay/10 px-4 py-3 text-sm text-clay">
          {submitError}
        </div>
      )}

      <Button type="submit" size="lg" disabled={isSubmitting} className="flex items-center justify-center gap-2">
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {isSubmitting
          ? "שולח ויוצר מסמך..."
          : editing
            ? "עדכון הטופס וחתימה מחדש"
            : isMedia
              ? "שליחת התשובה וחתימה"
              : "אישור וחתימה על הטופס"}
      </Button>
    </form>
  );
}
