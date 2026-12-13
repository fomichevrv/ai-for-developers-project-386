import { useEffect, useState, type FormEvent } from "react";

import { createEventType, listEventTypes } from "@/api";
import type { EventType } from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface EventTypeFormState {
  id: string;
  name: string;
  description: string;
  durationMinutes: string;
}

const emptyForm: EventTypeFormState = {
  id: "",
  name: "",
  description: "",
  durationMinutes: "30",
};

export function AdminTypesPage() {
  const [types, setTypes] = useState<EventType[]>([]);
  const [form, setForm] = useState<EventTypeFormState>(emptyForm);
  const [error, setError] = useState("");

  useEffect(() => {
    listEventTypes().then((result) => {
      if (result.data) {
        setTypes(result.data);
      }
    });
  }, []);

  function setField(field: keyof EventTypeFormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await createEventType({
      body: {
        id: form.id,
        name: form.name,
        description: form.description,
        durationMinutes: Number(form.durationMinutes),
      },
    });

    const created = result.data;
    if (created) {
      setTypes((prev) => [...prev, created]);
      setForm(emptyForm);
      setError("");
      return;
    }
    setError(result.error?.message ?? "Не удалось создать тип события.");
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col gap-8 bg-background px-4 py-12">
      <h1 className="font-heading text-4xl font-semibold tracking-tight">Типы событий</h1>

      <Card>
        <CardHeader>
          <CardTitle>Новый тип события</CardTitle>
          <CardDescription>
            Задайте идентификатор, название, описание и длительность — тип появится в списке ниже.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-2">
              <Label htmlFor="event-type-id">Идентификатор</Label>
              <Input
                id="event-type-id"
                value={form.id}
                onChange={(event) => setField("id", event.target.value)}
                placeholder="intro-call"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="event-type-name">Название</Label>
              <Input
                id="event-type-name"
                value={form.name}
                onChange={(event) => setField("name", event.target.value)}
                placeholder="Знакомство"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="event-type-description">Описание</Label>
              <Input
                id="event-type-description"
                value={form.description}
                onChange={(event) => setField("description", event.target.value)}
                placeholder="Первый созвон, чтобы познакомиться"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="event-type-duration">Длительность в минутах</Label>
              <Input
                id="event-type-duration"
                type="number"
                min={5}
                max={120}
                step={1}
                value={form.durationMinutes}
                onChange={(event) => setField("durationMinutes", event.target.value)}
                required
              />
            </div>
            {error !== "" && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            <Button type="submit">Создать тип</Button>
          </form>
        </CardContent>
      </Card>

      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-2xl font-semibold tracking-tight">Созданные типы</h2>
        {types.length === 0 ? (
          <p className="text-muted-foreground">Типов событий пока нет</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {types.map((type) => (
              <li className="rounded-lg border p-4" key={type.id}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-medium">{type.name}</span>
                  <span className="text-muted-foreground">{type.durationMinutes} мин</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{type.description}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
