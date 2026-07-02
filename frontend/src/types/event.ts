export interface FRCEvent {
  key: string;            // TBA event key, e.g. "2025wirab"
  name: string;           // "2025 Wisconsin Regional"
  year: number;
  startDate: string;      // ISO date string
  endDate: string;
  location: string;
  week: number | null;    // TBA week, 0-indexed (0 = Week 1); null = offseason
  stateProv: string | null;
  eventType: number | null; // TBA event_type (3/4 = championship)
}
