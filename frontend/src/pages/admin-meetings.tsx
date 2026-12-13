import { useEffect, useState } from "react";

import { listMeetings } from "@/api";
import type { Meeting } from "@/api";
import { dateTimeLabel } from "@/lib/datetime";

export function AdminMeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);

  useEffect(() => {
    listMeetings().then((result) => {
      if (result.data) {
        setMeetings(result.data);
      }
    });
  }, []);

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col gap-8 bg-background px-4 py-12">
      <h1 className="font-heading text-4xl font-semibold tracking-tight">Предстоящие встречи</h1>
      <p className="text-sm text-muted-foreground">Время московское (UTC+3), без пересчёта.</p>
      <section className="flex flex-col gap-4">
        {meetings.length === 0 ? (
          <p className="text-muted-foreground">Нет предстоящих встреч</p>
        ) : (
          // startAt уникален: интервалы броней не пересекаются.
          <ul className="flex flex-col gap-3">
            {meetings.map((meeting) => (
              <li className="rounded-lg border p-4" key={meeting.startAt}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium">{meeting.eventTypeName}</span>
                  <span className="text-muted-foreground">{dateTimeLabel(meeting.startAt)}</span>
                </div>
                <p className="mt-1 text-sm">{meeting.guestName}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {meeting.comment === undefined ? "Без комментария" : meeting.comment}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
