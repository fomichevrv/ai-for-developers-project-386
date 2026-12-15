// Smoke-checks a running deployment: the health endpoint, the served
// frontend and the owner/guest API scenario, including the 409 on a repeated
// booking. Usage: node scripts/smoke.mjs <base-url>
const baseUrl = process.argv[2] ?? "http://localhost:3000";
const base = baseUrl.replace(/\/+$/, "");

let failed = false;

function check(ok, title, detail = "") {
  failed ||= !ok;
  const mark = ok ? "ok" : "FAIL";
  console.log(`${mark}  ${title}${detail ? ` — ${detail}` : ""}`);
}

async function request(method, path, body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Not JSON: keep the raw text.
  }
  return { status: response.status, contentType: response.headers.get("content-type") ?? "", data };
}

try {
  const health = await request("GET", "/api/health");
  check(
    health.status === 200 && health.data?.status === "ok",
    "GET /api/health",
    `${health.status} ${JSON.stringify(health.data)}`,
  );

  const index = await request("GET", "/");
  const hasTitle =
    typeof index.data === "string" && index.data.includes("<title>Календарь звонков</title>");
  check(index.status === 200 && hasTitle, "GET / (SPA shell)", `${index.status}`);

  const assetPath =
    typeof index.data === "string" ? index.data.match(/\/assets\/[^"]+\.js/)?.[0] : undefined;
  if (assetPath) {
    const asset = await request("GET", assetPath);
    check(
      asset.status === 200 && asset.contentType.includes("javascript"),
      `GET ${assetPath}`,
      `${asset.status} ${asset.contentType}`,
    );
  } else {
    check(false, "GET /assets/*.js", "bundle reference not found in index.html");
  }

  for (const route of ["/booking", "/admin/types", "/admin/meetings"]) {
    const spaRoute = await request("GET", route);
    check(
      spaRoute.status === 200 &&
        typeof spaRoute.data === "string" &&
        spaRoute.data.includes("<title>Календарь звонков</title>"),
      `GET ${route} (SPA fallback)`,
      `${spaRoute.status}`,
    );
  }

  const eventTypeId = `smoke-${Date.now().toString(36)}`;
  const created = await request("POST", "/api/event-types", {
    id: eventTypeId,
    name: "Smoke-проверка",
    description: "Тип встречи, созданный проверкой выката",
    durationMinutes: 30,
  });
  check(created.status === 201, "POST /api/event-types", `${created.status}`);

  const slots = await request("GET", `/api/event-types/${eventTypeId}/slots`);
  check(
    slots.status === 200 && Array.isArray(slots.data) && slots.data.length > 0,
    `GET /api/event-types/${eventTypeId}/slots`,
    `${slots.status}, слотов: ${Array.isArray(slots.data) ? slots.data.length : "—"}`,
  );

  // Take the last slot of the window so a smoke run does not occupy the
  // nearest slots someone may want to book by hand.
  const slot = Array.isArray(slots.data) ? slots.data.at(-1) : undefined;
  if (slot) {
    const guestName = "Smoke-гость";
    const booking = await request("POST", "/api/bookings", {
      eventTypeId,
      startAt: slot,
      guestName,
      comment: "Проверка выката",
    });
    check(
      booking.status === 201 &&
        booking.data?.startAt === slot &&
        booking.data?.guestName === guestName,
      "POST /api/bookings",
      `${booking.status} ${slot}`,
    );

    const repeat = await request("POST", "/api/bookings", {
      eventTypeId,
      startAt: slot,
      guestName: "Второй гость",
    });
    check(
      repeat.status === 409 && typeof repeat.data?.message === "string",
      "POST /api/bookings (повторная бронь)",
      `${repeat.status} ${repeat.data?.message ?? ""}`,
    );

    const meetings = await request("GET", "/api/meetings");
    const found =
      Array.isArray(meetings.data) &&
      meetings.data.some((meeting) => meeting.startAt === slot && meeting.guestName === guestName);
    check(
      meetings.status === 200 && found,
      "GET /api/meetings (бронь видна владельцу)",
      `${meetings.status}`,
    );
  } else {
    check(false, "POST /api/bookings", "no free slot to book");
  }
} catch (error) {
  check(false, "HTTP-запросы", error.message);
}

process.exit(failed ? 1 : 0);
