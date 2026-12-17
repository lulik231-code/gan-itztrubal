// Core data model types, mirroring the Supabase schema.

export interface Event {
  id: string;
  title: string;
  description: string | null;
  event_date: string | null; // ISO date string (YYYY-MM-DD)
  is_active: boolean;
  consent_text: string;
  requires_health_declaration: boolean;
  health_declaration_text: string | null;
  what_to_bring: string | null;
  /** 'participation' = regular event consent; 'media' = consent to publish photos in media. */
  consent_type: 'participation' | 'media';
  /** Media events only: where the photos will be published (shown to parents). */
  media_outlets: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Child {
  id: string;
  full_name: string;
  class_name: string | null;
  parent_phone: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Submission {
  id: string;
  event_id: string;
  child_id: string;
  parent_full_name: string;
  parent_phone: string;
  parent_id_number: string | null;
  notes: string | null;
  health_declaration_checked: boolean;
  health_notes: string | null;
  general_consent_checked: boolean;
  /** Regular events: optional documentation photos. Media events: the answer (true = approves publication). */
  photo_consent_checked: boolean | null;
  signature_data_url: string | null;
  pdf_storage_path: string;
  pdf_public_url: string | null;
  submitted_at: string;
  edited_at: string | null;
  ip_address: string | null;
}

// Joined view used in the admin dashboard submissions table
export interface SubmissionWithRelations extends Submission {
  events: Pick<Event, 'id' | 'title' | 'event_date'> | null;
  children: Pick<Child, 'id' | 'full_name' | 'class_name'> | null;
}

export interface NewEventInput {
  title: string;
  description: string;
  event_date: string;
  consent_text: string;
  requires_health_declaration: boolean;
  health_declaration_text: string;
}

export interface ParentFormInput {
  parentFullName: string;
  parentPhone: string;
  parentIdNumber: string;
  notes: string;
  healthDeclarationChecked: boolean;
  healthNotes: string;
  generalConsentChecked: boolean;
  photoConsentChecked: boolean | null;
  signatureDataUrl: string; // base64 PNG from the signature canvas
}

export interface EarlyRelease {
  id: string;
  child_id: string;
  release_date: string; // YYYY-MM-DD
  release_time: string; // HH:MM
  teacher_name: string | null;
  parent_full_name: string;
  parent_id_number: string;
  parent_phone: string;
  child_id_number: string;
  pickup_name: string;
  pickup_id_number: string;
  pickup_relation: string;
  pickup_phone: string;
  pdf_storage_path: string;
  submitted_at: string;
  children?: Pick<Child, 'id' | 'full_name' | 'class_name'> | null;
}

export interface ReleaseRequest {
  id: string;
  child_id: string;
  request_date: string; // YYYY-MM-DD
  from_time: string;
  to_time: string;
  teacher_name: string;
  kindergarten_name: string;
  parent_full_name: string;
  parent_relation: string;
  pickup_name: string;
  pickup_phone: string;
  reason: string;
  pdf_storage_path: string;
  submitted_at: string;
  children?: Pick<Child, 'id' | 'full_name' | 'class_name'> | null;
}

export interface StandingRelease {
  id: string;
  child_id: string;
  kindergarten_name: string;
  release_type: 'daycare' | 'adaptation' | 'other';
  reason_text: string | null;
  schedule: { day: number; time: string }[];
  start_date: string;
  notes: string | null;
  parent1_name: string;
  parent2_name: string | null;
  attachments: { path: string; name: string; type: string }[];
  pdf_storage_path: string;
  package_storage_path: string;
  status: 'pending' | 'approved';
  signed_storage_path: string | null;
  approved_at: string | null;
  inspector_token: string | null;
  inspector_token_expires_at: string | null;
  inspector_name: string | null;
  submitted_at: string;
  children?: Pick<Child, 'id' | 'full_name' | 'class_name'> | null;
}

export interface KindergartenTeacher {
  id: string;
  full_name: string;
  sort_order: number;
}
