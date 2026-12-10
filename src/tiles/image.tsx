import { useEffect, useState } from "preact/hooks";
import { domainOf } from "../ha/entities";
import { haUrl } from "../ha/store";
import { t } from "../i18n";
import { LastChanged, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

/** The picture's URL: HA's entity_picture, refreshed for cameras every `refresh` s and for images when they change. */
function usePicture(ent: TileProps["ent"], refresh: number): string {
  const [tick, setTick] = useState(0);
  const camera = !!ent && domainOf(ent.entity_id) === "camera";
  useEffect(() => {
    if (!camera || refresh <= 0) return;
    const timer = setInterval(() => !document.hidden && setTick(n => n + 1), refresh * 1000);
    return () => clearInterval(timer);
  }, [camera, refresh]);
  const pic = typeof ent?.attributes.entity_picture === "string" ? ent.attributes.entity_picture : "";
  if (!pic) return "";
  if (pic.startsWith("data:")) return pic;
  const url = haUrl(pic);
  return url + (url.includes("?") ? "&" : "?") + "_=" + (camera ? tick : ent!.state);
}

/** A picture from HA: a camera, or an image entity such as a vacuum's map. */
function ImageTile({ tile, ent, ctx }: TileProps) {
  const refresh = typeof tile.options.refresh === "number" ? tile.options.refresh : 10;
  const src = usePicture(ent, refresh);
  const fit = tile.options.fit === "cover" ? "cover" : "contain";
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class={"tile--image" + (tile.options.showName === true ? "" : " no-name")}>
      <div class="tile-image">
        {src && !failed ? <img src={src} alt="" style={{ objectFit: fit }} draggable={false} onError={() => setFailed(true)} /> : <span class="tile-empty">{t("tile.no_picture")}</span>}
      </div>
    </TileFrame>
  );
}

function ImageDetails({ tile, ent }: TileProps) {
  const refresh = typeof tile.options.refresh === "number" ? tile.options.refresh : 10;
  const src = usePicture(ent, refresh);
  return (
    <div class="details-image">
      {src ? <img src={src} alt="" draggable={false} /> : <span class="tile-empty">{t("tile.no_picture")}</span>}
      <LastChanged ts={ent?.last_changed} />
    </div>
  );
}

export const imageTile: TileType = {
  type: "image",
  label: "tile.type.image",
  description: "tile.desc.image",
  domains: ["image", "camera"],
  defaultSize: { w: 4, h: 4 },
  services: [],
  options: [
    {
      key: "fit",
      label: "editor.opt.fit",
      kind: "choice",
      default: "contain",
      choices: [
        { value: "contain", label: "editor.opt.fit_contain" },
        { value: "cover", label: "editor.opt.fit_cover" },
      ],
    },
    { key: "refresh", label: "editor.opt.refresh", kind: "number", default: 10, min: 0, max: 600, step: 5 },
    { key: "showName", label: "editor.opt.show_name", kind: "bool", default: false },
  ],
  Component: ImageTile,
  Details: ImageDetails,
};
