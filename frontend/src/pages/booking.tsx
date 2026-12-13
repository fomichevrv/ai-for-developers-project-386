import { useEffect, useState } from "react";
import { Link } from "react-router";

import { listEventTypes, listSlots } from "@/api";
import type { EventType } from "@/api";
import { Button } from "@/components/ui/button";

interface SlotDay {
  day: string;
  label: string;
  slots: string[];
}

const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

const WEEKDAYS = [
  "воскресенье",
  "понедельник",
  "вторник",
  "среда",
  "четверг",
  "пятница",
  "суббота",
];

// The label is derived straight from the ISO date of the slot: the day is
// always the owner's calendar day, never converted to the guest's zone.
function dayLabel(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] ?? "";
  const monthName = MONTHS_GENITIVE[month - 1] ?? "";
  return `${date} ${monthName}, ${weekday}`;
}

function groupSlotsByDay(slots: string[]): SlotDay[] {
  const groups = new Map<string, string[]>();
  for (const slot of slots) {
    const day = slot.slice(0, 10);
    const daySlots = groups.get(day);
    if (daySlots === undefined) {
      groups.set(day, [slot]);
    } else {
      daySlots.push(slot);
    }
  }
  return [...groups.entries()].map(([day, daySlots]) => ({
    day,
    label: dayLabel(day),
    slots: daySlots,
  }));
}

export function BookingPage() {
  const [types, setTypes] = useState<EventType[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  useEffect(() => {
    listEventTypes().then((result) => {
      if (result.data) {
        setTypes(result.data);
      }
    });
  }, []);

  const selectedType = types.find((type) => type.id === selectedTypeId) ?? null;

  async function handleSelectType(type: EventType) {
    setSelectedTypeId(type.id);
    setSelectedSlot(null);
    const result = await listSlots({ path: { id: type.id } });
    setSlots(result.data ?? []);
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col gap-8 bg-background px-4 py-12">
      <h1 className="font-heading text-4xl font-semibold tracking-tight">Запись на звонок</h1>

      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-2xl font-semibold tracking-tight">Выберите тип события</h2>
        {types.length === 0 ? (
          <p className="text-muted-foreground">Типов событий пока нет</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {types.map((type) => (
              <li key={type.id}>
                <button
                  type="button"
                  aria-pressed={selectedTypeId === type.id}
                  className="flex w-full flex-col gap-1 rounded-lg border p-4 text-left"
                  onClick={() => handleSelectType(type)}
                >
                  <span className="font-medium">{type.name}</span>
                  <span className="text-sm text-muted-foreground">{type.description}</span>
                  <span className="text-sm text-muted-foreground">{type.durationMinutes} мин</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selectedType !== null && (
        <section className="flex flex-col gap-4">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">Свободные слоты</h2>
          <p className="text-sm text-muted-foreground">Время московское (UTC+3), без пересчёта.</p>
          {slots.length === 0 ? (
            <p className="text-muted-foreground">Нет свободных слотов в окне записи.</p>
          ) : (
            <div className="flex flex-col gap-6">
              {groupSlotsByDay(slots).map((group) => (
                <section key={group.day} className="flex flex-col gap-2">
                  <h3 className="font-medium">{group.label}</h3>
                  <ul className="flex flex-wrap gap-2">
                    {group.slots.map((slot) => (
                      <li key={slot}>
                        <Button
                          type="button"
                          variant={selectedSlot === slot ? "default" : "outline"}
                          aria-pressed={selectedSlot === slot}
                          onClick={() => setSelectedSlot(slot)}
                        >
                          {slot.slice(11, 16)}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>
      )}

      <Button asChild size="lg" variant="outline">
        <Link to="/">На главную</Link>
      </Button>
    </main>
  );
}
