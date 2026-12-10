import { useEffect, useState } from "preact/hooks";
import { lang } from "../i18n";

export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const time = new Intl.DateTimeFormat(lang.value, { hour: "2-digit", minute: "2-digit" }).format(now);
  const date = new Intl.DateTimeFormat(lang.value, { weekday: "short", day: "numeric", month: "short" }).format(now);
  return (
    <div class="clock">
      <span class="clock-time">{time}</span>
      <span class="clock-date">{date}</span>
    </div>
  );
}
