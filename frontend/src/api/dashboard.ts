import apiFetch from './client';
import type {
  Note,
  Reminder,
  UtilitiesMap,
} from '../types';

export function fetchUtilities(): Promise<UtilitiesMap> {
  return apiFetch<UtilitiesMap>('/api/utilities');
}

export function fetchReminders(): Promise<Reminder[]> {
  return apiFetch<Reminder[]>('/api/reminders');
}

export function fetchNotes(): Promise<Note[]> {
  return apiFetch<Note[]>('/api/notes');
}
