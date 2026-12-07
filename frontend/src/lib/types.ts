// Mirrors backend/app/schemas.py

export type FosterStage = 'unknown' | 'preparing' | 'settling_in' | 'daily_care' | 'adoption_prep' | 'goodbye';
export type EventCategory = 'vet' | 'medication' | 'care' | 'foster' | 'other';
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export type MemoryCategory = 'instruction' | 'health' | 'diet' | 'behavior' | 'preference' | 'routine' | 'other';

export interface Pet {
  name: string;
  foster_stage: FosterStage;
  arrival_date: string | null;
  age: string;
  sex: string;
  coat: string;
  weight: string;
  foster_org: string;
  org_contact: string;
  vet: string;
  notes: string;
  updated_at: string;
}

export interface Settings {
  caregiver_name: string;
  timezone: string;
}

export interface CalEvent {
  id: number;
  title: string;
  start: string; // local 'YYYY-MM-DDTHH:MM'
  end: string | null;
  all_day: boolean;
  category: EventCategory;
  recurrence: Recurrence;
  recurrence_until: string | null;
  reminder_minutes: number | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Occurrence extends CalEvent {
  occurrence_start: string;
  occurrence_end: string | null;
}

export interface Task {
  id: number;
  title: string;
  notes: string;
  due_date: string | null;
  due_time: string | null;
  recurrence: Recurrence;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Memory {
  id: number;
  content: string;
  category: MemoryCategory;
  source: 'agent' | 'user';
  created_at: string;
  updated_at: string;
}

export interface ProposalItem {
  verb: string;
  title: string;
  detail: string;
  category?: EventCategory;
  status: 'pending' | 'done' | 'failed' | 'declined' | 'dismissed';
  error?: string;
}

export interface ProposalData {
  action_id: number;
  status: 'pending' | 'done' | 'partly_done' | 'declined' | 'dismissed' | 'expired';
  items: ProposalItem[];
}

export interface FeedItem {
  id: number;
  kind: 'user' | 'assistant' | 'proposal' | 'notice';
  text: string;
  data: ProposalData | null;
  created_at: string;
}

export type DataKind = 'events' | 'tasks' | 'memories' | 'pet';

export interface ChatResponse {
  items: FeedItem[];
  changed: DataKind[];
}

export const STAGES: { value: FosterStage; label: string }[] = [
  { value: 'preparing', label: 'Preparing' },
  { value: 'settling_in', label: 'Settling in' },
  { value: 'daily_care', label: 'Daily care' },
  { value: 'adoption_prep', label: 'Adoption prep' },
  { value: 'goodbye', label: 'Goodbye' },
];
