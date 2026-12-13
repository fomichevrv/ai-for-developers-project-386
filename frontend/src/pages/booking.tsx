import { Link } from "react-router";

import { Button } from "@/components/ui/button";

export function BookingPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-4 text-center">
      <h1 className="font-heading text-4xl font-semibold tracking-tight">Запись на звонок</h1>
      <p className="max-w-xl text-balance text-muted-foreground">
        Скоро здесь можно будет записаться на звонок.
      </p>
      <Button asChild size="lg" variant="outline">
        <Link to="/">На главную</Link>
      </Button>
    </main>
  );
}
