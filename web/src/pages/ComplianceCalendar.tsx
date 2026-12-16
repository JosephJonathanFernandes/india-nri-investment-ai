import React, { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useLanguage } from '@/context/LanguageContext';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Navbar } from '@/components/layout/Navbar';
import {
  CalendarDays,
  Download,
  ExternalLink,
  Calculator,
  FileCheck,
  FileText,
  Clock,
  Info,
} from 'lucide-react';

interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  category: 'TAX' | 'REPORTING' | 'DOCUMENT';
  dueDate: string;
  recurring: string;
  sourceUrl?: string;
  actionPath?: string;
}

interface CalendarResponse {
  events: CalendarEvent[];
  eventDriven: CalendarEvent[];
  generatedAt: string;
  disclaimer: string;
}

const CATEGORY_META: Record<
  string,
  { label: string; icon: any; variant: 'eligible' | 'verification' | 'illustrative' }
> = {
  TAX: { label: 'Tax', icon: Calculator, variant: 'eligible' },
  REPORTING: { label: 'Reporting', icon: FileCheck, variant: 'verification' },
  DOCUMENT: { label: 'Document', icon: FileText, variant: 'illustrative' },
};

function icsDate(date: string): string {
  return date.replace(/-/g, '');
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function buildIcs(events: CalendarEvent[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NRI Investment Simplifier//Compliance Calendar//EN',
    'CALSCALE:GREGORIAN',
  ];
  for (const event of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${event.id}@nri-investment-simplifier`);
    lines.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`);
    lines.push(`DTSTART;VALUE=DATE:${icsDate(event.dueDate)}`);
    lines.push(`DTEND;VALUE=DATE:${icsDate(event.dueDate)}`);
    lines.push(`SUMMARY:${escapeIcs(event.title)}`);
    lines.push(`DESCRIPTION:${escapeIcs(event.description)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function googleCalendarUrl(event: CalendarEvent): string {
  const start = icsDate(event.dueDate);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${start}`,
    details: event.description,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function ComplianceCalendar() {
  const { t } = useLanguage();
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'TAX' | 'REPORTING' | 'DOCUMENT'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<CalendarResponse>('/compliance/calendar')
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err) => setError(err.message || 'Failed to load the compliance calendar.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(
    () => (data?.events ?? []).filter((e) => filter === 'ALL' || e.category === filter),
    [data, filter]
  );

  const grouped = useMemo(() => {
    const groups = new Map<string, CalendarEvent[]>();
    for (const event of filtered) {
      const key = event.dueDate.slice(0, 7);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(event);
    }
    return [...groups.entries()];
  }, [filtered]);

  const downloadIcs = () => {
    if (!data) return;
    const blob = new Blob([buildIcs(filtered)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nri-compliance-calendar.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-navy-900">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <CalendarDays className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              {t('page.calendar')}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              The next 12 months of Indian tax and reporting deadlines for your profile, plus
              event-driven obligations like 15CA/15CB.
            </p>
          </div>
          <Button variant="emerald" onClick={downloadIcs} disabled={!data || filtered.length === 0}>
            <Download className="w-4 h-4 mr-1" /> Download .ics
          </Button>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-2 mb-6">
          {(['ALL', 'TAX', 'REPORTING', 'DOCUMENT'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                filter === cat
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-navy-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:border-emerald-400'
              }`}
            >
              {cat === 'ALL' ? 'All' : CATEGORY_META[cat].label}
            </button>
          ))}
        </div>

        {loading ? (
          <Card className="p-6">
            <div className="h-4 w-1/3 rounded skeleton mb-3" />
            <div className="h-3 w-2/3 rounded skeleton" />
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              {grouped.length === 0 && (
                <Card className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
                  No events in this category for the next 12 months.
                </Card>
              )}
              {grouped.map(([month, events]) => (
                <div key={month}>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3">
                    {new Date(`${month}-01T00:00:00Z`).toLocaleString(undefined, {
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })}
                  </h2>
                  <div className="space-y-2">
                    {events.map((event) => {
                      const meta = CATEGORY_META[event.category] ?? CATEGORY_META.TAX;
                      const Icon = meta.icon;
                      return (
                        <Card key={event.id} className="p-4">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-semibold text-sm text-navy-900 dark:text-white">
                                  {event.title}
                                </h3>
                                <Badge variant={meta.variant} className="text-[10px]">
                                  {meta.label}
                                </Badge>
                                <span className="text-[11px] text-gray-400 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {new Date(`${event.dueDate}T00:00:00Z`).toLocaleDateString(
                                    undefined,
                                    { timeZone: 'UTC' }
                                  )}
                                </span>
                              </div>
                              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                {event.description}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <a
                                href={googleCalendarUrl(event)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 text-gray-400 hover:text-emerald-600 transition-colors"
                                aria-label={`Add ${event.title} to Google Calendar`}
                                title="Add to Google Calendar"
                              >
                                <CalendarDays className="w-4 h-4" />
                              </a>
                              {event.sourceUrl && (
                                <a
                                  href={event.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 text-gray-400 hover:text-emerald-600 transition-colors"
                                  aria-label={`Source for ${event.title}`}
                                  title="Official source"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              )}
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader className="p-5 pb-3">
                  <CardTitle className="text-base">Event-driven obligations</CardTitle>
                  <CardDescription>
                    No fixed date — act these when the trigger happens.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5 pt-0 space-y-3">
                  {(data?.eventDriven ?? []).map((event) => (
                    <div
                      key={event.id}
                      className="rounded-xl border border-gray-100 dark:border-white/10 bg-white dark:bg-navy-800 p-3"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-navy-900 dark:text-white">
                          {event.title}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {event.description}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {data && (
                <div className="p-4 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900/30 dark:bg-blue-900/10 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
                  <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{data.disclaimer}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
