import { useEffect, useState } from "react";

import { health } from "@/api/sdk.gen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type BackendState = { status: "loading" } | { status: "ok" } | { status: "error" };

function App() {
  const [state, setState] = useState<BackendState>({ status: "loading" });

  // The call goes through the SDK generated from the OpenAPI contract.
  useEffect(() => {
    let active = true;
    health()
      .then(({ data }) => {
        if (active) {
          setState(data ? { status: "ok" } : { status: "error" });
        }
      })
      .catch(() => {
        if (active) {
          setState({ status: "error" });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const recheckBackend = () => {
    setState({ status: "loading" });
    health()
      .then(({ data }) => {
        setState(data ? { status: "ok" } : { status: "error" });
      })
      .catch(() => {
        setState({ status: "error" });
      });
  };

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Календарь звонков</CardTitle>
          <CardDescription>
            Каркас приложения: фронтенд, бекенд и OpenAPI-контракт уже работают.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Бекенд</span>
            {state.status === "loading" && <Badge variant="outline">проверяем…</Badge>}
            {state.status === "ok" && <Badge>работает</Badge>}
            {state.status === "error" && <Badge variant="destructive">недоступен</Badge>}
          </div>
          <Button size="sm" variant="outline" onClick={recheckBackend}>
            Проверить
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default App;
