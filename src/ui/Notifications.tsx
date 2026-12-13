import { signal } from "@preact/signals";
import { dismissNotification, notifications } from "../ha/store";
import { t } from "../i18n";
import { play } from "../sound";
import { hm } from "./time";

export const notifOpen = signal(false);

/** HA's markdown, read as plain text: links keep their label, emphasis marks go. */
export function plainText(md: string): string {
  return md
    .split(/(`[^`\n]*`)/)
    .map(part =>
      part.startsWith("`") && part.endsWith("`") && part.length > 1
        ? part.slice(1, -1)
        : part
            .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
            .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
            .replace(/^#{1,6}\s+/gm, "")
            .replace(/(\*\*|__)(?=\S)(.+?)\1/g, "$2")
            .replace(/(^|[^\w*])\*(?=\S)([^*\n]+?)\*(?!\w)/g, "$1$2")
            .replace(/(^|[^\w])_(?=\S)([^_\n]+?)_(?!\w)/g, "$1$2"),
    )
    .join("")
    .trim();
}

/** How many notifications HA has; a click opens the list. Hidden when there are none. */
export function NotificationsButton() {
  const n = notifications.value.length;
  if (!n) return null;
  return (
    <button
      class="board-notif"
      title={t("notif.title")}
      onClick={() => {
        play("open");
        notifOpen.value = true;
      }}
    >
      {n}
    </button>
  );
}

function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString(undefined, hm()) : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function NotificationsWindow({ readOnly }: { readOnly: boolean }) {
  if (!notifOpen.value) return null;
  const list = notifications.value;
  const close = () => {
    play("close");
    notifOpen.value = false;
  };
  const dismiss = (id: string) => {
    play("select");
    dismissNotification(id).catch(() => play("error"));
  };
  return (
    <div class="details-scrim" onPointerDown={e => e.target === e.currentTarget && close()}>
      <div class="details details--notif">
        <div class="details-head">
          <span class="sq" />
          <span class="details-title">{t("notif.title")}</span>
          <span class="details-state">{list.length || ""}</span>
          <button class="details-close" onClick={close} aria-label={t("details.close")} />
        </div>
        <div class="details-body">
          {!list.length && <p class="details-note">{t("notif.none")}</p>}
          <div class="notif-list">
            {list.map(n => (
              <div class="notif-item" key={n.notification_id}>
                <div class="notif-head">
                  <b>{plainText(n.title || "") || t("notif.title")}</b>
                  <small>{when(n.created_at)}</small>
                </div>
                <p class="notif-msg">{plainText(n.message)}</p>
                {!readOnly && (
                  <button class="ed-btn" onClick={() => dismiss(n.notification_id)}>
                    {t("notif.dismiss")}
                  </button>
                )}
              </div>
            ))}
          </div>
          {!readOnly && list.length > 1 && (
            <div class="ed-foot">
              <button class="ed-btn" onClick={() => list.forEach(n => dismiss(n.notification_id))}>
                {t("notif.dismiss_all")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
