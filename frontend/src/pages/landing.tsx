import { CalendarDays, Clock, Phone } from "lucide-react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const steps = [
  {
    icon: Clock,
    title: "Выберите тип встречи",
    description: "Типы встреч отличаются названием, описанием и длительностью.",
  },
  {
    icon: CalendarDays,
    title: "Откройте календарь",
    description: "Свободное время доступно на ближайшие 14 дней.",
  },
  {
    icon: Phone,
    title: "Занимайте свободный слот",
    description: "Выберите удобное время и запишитесь на звонок.",
  },
] as const;

export function LandingPage() {
  return (
    <main className="flex min-h-svh flex-col bg-background">
      <section className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">Календарь звонков</h1>
        <p className="max-w-xl text-balance text-muted-foreground">
          Запись на звонок: владелец публикует доступное для встреч время, а гость выбирает
          свободный слот и записывается.
        </p>
        <Button asChild size="lg">
          <Link to="/booking">Записаться на звонок</Link>
        </Button>
      </section>
      <section className="mx-auto w-full max-w-4xl px-4 pb-16">
        <h2 className="mb-8 text-center font-heading text-2xl font-semibold tracking-tight">
          Как это работает
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {steps.map(({ description, icon: Icon, title }, index) => (
            <Card key={title} size="sm">
              <CardHeader>
                <CardDescription className="flex items-center gap-1.5">
                  <Icon className="size-3.5" />
                  Шаг {index + 1}
                </CardDescription>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>
      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        Календарь звонков — учебный проект Хекслета
      </footer>
    </main>
  );
}
