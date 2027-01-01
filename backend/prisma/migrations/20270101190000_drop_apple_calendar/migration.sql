-- Remove Apple Calendar widget, events, and sync state.

DELETE FROM "WidgetLayout" WHERE "widgetId" = 'calendar';

DROP TABLE IF EXISTS "CalendarSyncState";
DROP TABLE IF EXISTS "CalendarSyncLog";
DROP TABLE IF EXISTS "CalendarEvent";

-- Recreate WidgetId without calendar (ADD VALUE cannot remove enum members).
CREATE TYPE "WidgetId_new" AS ENUM (
  'electricityMonthly',
  'electricityBills',
  'electricityIntervals',
  'electricityCurrent',
  'waterMonthly',
  'waterBills',
  'waterDaily',
  'gasMonthly',
  'gasBills',
  'reminders',
  'notes',
  'localRestrictions'
);

ALTER TABLE "WidgetLayout" ALTER COLUMN "widgetId" TYPE "WidgetId_new" USING (
  "widgetId"::text::"WidgetId_new"
);

DROP TYPE "WidgetId";
ALTER TYPE "WidgetId_new" RENAME TO "WidgetId";
