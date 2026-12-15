import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { createBooking, listEventTypes, listSlots } from "@/api";
import type { Booking, CreateBookingRequest, EventType } from "@/api";
import { dateTimeLabel, dayLabel, dayOf, timeLabel } from "@/lib/datetime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SlotDay {
  day: string;
  label: string;
  slots: string[];
}

function groupSlotsByDay(slots: string[]): SlotDay[] {
  const groups = new Map<string, string[]>();
  for (const slot of slots) {
    const day = dayOf(slot);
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
  const [guestName, setGuestName] = useState("");
  const [comment, setComment] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [confirmation, setConfirmation] = useState<Booking | null>(null);
  const formHeadingRef = useRef<HTMLHeadingElement>(null);
  const confirmationHeadingRef = useRef<HTMLHeadingElement>(null);
  const slotsHeadingRef = useRef<HTMLHeadingElement>(null);
  const shouldFocusSlotsRef = useRef(false);

  useEffect(() => {
    listEventTypes().then((result) => {
      if (result.data) {
        setTypes(result.data);
      }
    });
  }, []);

  useEffect(() => {
    if (selectedSlot === null) {
      return;
    }
    const heading = formHeadingRef.current;
    if (heading === null) {
      return;
    }
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }, [selectedSlot]);

  useEffect(() => {
    if (confirmation === null) {
      return;
    }
    const heading = confirmationHeadingRef.current;
    if (heading === null) {
      return;
    }
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }, [confirmation]);

  useEffect(() => {
    if (!shouldFocusSlotsRef.current || confirmation !== null) {
      return;
    }
    shouldFocusSlotsRef.current = false;
    const heading = slotsHeadingRef.current;
    if (heading === null) {
      return;
    }
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }, [confirmation]);

  const selectedType = types.find((type) => type.id === selectedTypeId) ?? null;
  const confirmedTypeName =
    confirmation === null
      ? ""
      : (types.find((type) => type.id === confirmation.eventTypeId)?.name ??
        confirmation.eventTypeId);

  async function handleSelectType(type: EventType) {
    setSelectedTypeId(type.id);
    setSelectedSlot(null);
    setBookingError("");
    const result = await listSlots({ path: { id: type.id } });
    setSlots(result.data ?? []);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedType === null || selectedSlot === null) {
      return;
    }
    const body: CreateBookingRequest = {
      eventTypeId: selectedType.id,
      startAt: selectedSlot,
      guestName,
    };
    if (comment !== "") {
      body.comment = comment;
    }
    const result = await createBooking({ body });

    const created = result.data;
    if (created) {
      setConfirmation(created);
      setSelectedSlot(null);
      setGuestName("");
      setComment("");
      setBookingError("");
      // Забронированный слот исчезает из календаря: рефетчим слоты.
      const slotsResult = await listSlots({ path: { id: selectedType.id } });
      setSlots(slotsResult.data ?? []);
      return;
    }
    setBookingError(result.error?.message ?? "Не удалось создать бронирование.");
  }

  function handleBookAnother() {
    shouldFocusSlotsRef.current = true;
    setConfirmation(null);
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
          <h2
            ref={slotsHeadingRef}
            tabIndex={-1}
            className="scroll-mt-4 font-heading text-2xl font-semibold tracking-tight outline-none"
          >
            Свободные слоты
          </h2>
          <p className="text-sm text-muted-foreground">Время московское (UTC+3), без пересчёта.</p>
          {slots.length === 0 ? (
            <p className="text-muted-foreground">Нет свободных слотов в окне записи.</p>
          ) : (
            <div className="flex flex-col gap-6">
              {groupSlotsByDay(slots).map((group) => (
                <Fragment key={group.day}>
                  <section className="flex flex-col gap-2">
                    <h3 className="font-medium">{group.label}</h3>
                    <ul className="flex flex-wrap gap-2">
                      {group.slots.map((slot) => (
                        <li key={slot}>
                          <Button
                            type="button"
                            variant={selectedSlot === slot ? "default" : "outline"}
                            aria-pressed={selectedSlot === slot}
                            onClick={() => {
                              setSelectedSlot(slot);
                              setBookingError("");
                            }}
                          >
                            {timeLabel(slot)}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                  {selectedSlot !== null && dayOf(selectedSlot) === group.day && (
                    <section
                      aria-labelledby="booking-form-title"
                      className="flex flex-col gap-4 rounded-lg border p-4"
                    >
                      <h2
                        id="booking-form-title"
                        ref={formHeadingRef}
                        tabIndex={-1}
                        className="scroll-mt-4 font-heading text-2xl font-semibold tracking-tight outline-none"
                      >
                        Бронирование звонка
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {`Выбранный слот: ${dateTimeLabel(selectedSlot)} (московское время).`}
                      </p>
                      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                        <div className="grid gap-2">
                          <Label htmlFor="guest-name">Имя</Label>
                          <Input
                            id="guest-name"
                            value={guestName}
                            maxLength={100}
                            onChange={(event) => setGuestName(event.target.value)}
                            required
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="guest-comment">Комментарий (необязательно)</Label>
                          <Input
                            id="guest-comment"
                            value={comment}
                            maxLength={500}
                            onChange={(event) => setComment(event.target.value)}
                          />
                        </div>
                        {bookingError !== "" && (
                          <p className="text-sm text-destructive" role="alert">
                            {bookingError}
                          </p>
                        )}
                        <Button type="submit">Записаться</Button>
                      </form>
                    </section>
                  )}
                </Fragment>
              ))}
            </div>
          )}
        </section>
      )}

      {confirmation !== null && (
        <section
          aria-labelledby="booking-confirmation-title"
          className="flex flex-col gap-3 rounded-lg border p-4"
        >
          <h2
            id="booking-confirmation-title"
            ref={confirmationHeadingRef}
            tabIndex={-1}
            className="scroll-mt-4 font-heading text-2xl font-semibold tracking-tight outline-none"
          >
            Бронирование подтверждено
          </h2>
          <p>{`Вы записаны на «${confirmedTypeName}» — ${dateTimeLabel(confirmation.startAt)} (московское время).`}</p>
          <div>
            <Button type="button" variant="outline" onClick={handleBookAnother}>
              Записаться ещё раз
            </Button>
          </div>
        </section>
      )}

      <Button asChild size="lg" variant="outline">
        <Link to="/">На главную</Link>
      </Button>
    </main>
  );
}
