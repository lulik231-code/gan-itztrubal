"use server";

import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export interface EventActionResult {
  error?: string;
}

export async function createEventAction(formData: FormData): Promise<EventActionResult> {
  const { user } = await requireAdmin();
  const supabase = await createClient();

  const title = (formData.get("title") as string)?.trim();
  const description = (formData.get("description") as string)?.trim();
  const eventDate = formData.get("event_date") as string;
  const consentText = (formData.get("consent_text") as string)?.trim();
  const requiresHealthDeclaration = formData.get("requires_health_declaration") === "on";
  const healthDeclarationText = (formData.get("health_declaration_text") as string)?.trim();
  const whatToBring = (formData.get("what_to_bring") as string)?.trim();
  const isMedia = formData.get("consent_type") === "media";
  const mediaOutlets = (formData.get("media_outlets") as string)?.trim();

  if (!title) {
    return { error: "שם האירוע הוא שדה חובה." };
  }
  if (isMedia && !mediaOutlets) {
    return { error: "יש לכתוב באיזו מדיה יפורסמו התמונות." };
  }
  if (isMedia && !eventDate) {
    return { error: "תאריך האירוע הוא שדה חובה באישור פרסום." };
  }

  const { data, error } = await supabase
    .from("events")
    .insert({
      title,
      description: description || null,
      event_date: eventDate || null,
      consent_text: consentText || undefined,
      // A media publication consent has no health declaration or packing list.
      requires_health_declaration: isMedia ? false : requiresHealthDeclaration,
      health_declaration_text: isMedia ? null : healthDeclarationText || null,
      what_to_bring: isMedia ? null : whatToBring || null,
      consent_type: isMedia ? "media" : "participation",
      media_outlets: isMedia ? mediaOutlets : null,
      created_by: user.email,
    })
    .select("id")
    .single();

  if (error) {
    console.error("createEventAction error:", error);
    return { error: "שגיאה ביצירת האירוע. נסו שוב." };
  }

  revalidatePath("/admin/dashboard");
  redirect(`/admin/events/${data.id}`);
}

export async function updateEventAction(eventId: string, formData: FormData): Promise<EventActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const title = (formData.get("title") as string)?.trim();
  const description = (formData.get("description") as string)?.trim();
  const eventDate = formData.get("event_date") as string;
  const consentText = (formData.get("consent_text") as string)?.trim();
  const requiresHealthDeclaration = formData.get("requires_health_declaration") === "on";
  const healthDeclarationText = (formData.get("health_declaration_text") as string)?.trim();
  const whatToBring = (formData.get("what_to_bring") as string)?.trim();
  const isActive = formData.get("is_active") === "on";
  const mediaOutlets = (formData.get("media_outlets") as string)?.trim();

  if (!title) {
    return { error: "שם האירוע הוא שדה חובה." };
  }

  // The consent type is fixed when the event is created; read it from the DB.
  const { data: existing } = await supabase
    .from("events")
    .select("consent_type")
    .eq("id", eventId)
    .single<{ consent_type: string }>();
  const isMedia = existing?.consent_type === "media";

  if (isMedia && !mediaOutlets) {
    return { error: "יש לכתוב באיזו מדיה יפורסמו התמונות." };
  }

  const { error } = await supabase
    .from("events")
    .update({
      title,
      description: description || null,
      event_date: eventDate || null,
      consent_text: consentText || undefined,
      requires_health_declaration: isMedia ? false : requiresHealthDeclaration,
      health_declaration_text: isMedia ? null : healthDeclarationText || null,
      what_to_bring: isMedia ? null : whatToBring || null,
      ...(isMedia ? { media_outlets: mediaOutlets } : {}),
      is_active: isActive,
    })
    .eq("id", eventId);

  if (error) {
    console.error("updateEventAction error:", error);
    return { error: "שגיאה בעדכון האירוע. נסו שוב." };
  }

  revalidatePath("/admin/dashboard");
  revalidatePath(`/admin/events/${eventId}`);
  return {};
}

export async function deleteEventAction(eventId: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("events").delete().eq("id", eventId);
  revalidatePath("/admin/dashboard");
  redirect("/admin/dashboard");
}
