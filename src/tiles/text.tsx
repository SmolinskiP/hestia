import { useTemplate } from "../ha/template";
import { TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

/** Free text: a heading, a note, an instruction on the board. */
function TextTile({ tile, ent, ctx }: TileProps) {
  const text = useTemplate(typeof tile.options.text === "string" ? tile.options.text : "");
  const style = typeof tile.options.style === "string" ? tile.options.style : "body";
  const align = typeof tile.options.align === "string" ? tile.options.align : "left";
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} name="" class={`tile--text is-${style} align-${align}`}>
      <div class="tile-text">{text}</div>
    </TileFrame>
  );
}

export const textTile: TileType = {
  type: "text",
  label: "tile.type.text",
  description: "tile.desc.text",
  domains: [],
  needsEntity: false,
  defaultSize: { w: 4, h: 1 },
  services: [],
  options: [
    { key: "text", label: "editor.opt.text", kind: "text" },
    {
      key: "style",
      label: "editor.opt.text_style",
      kind: "choice",
      default: "body",
      choices: [
        { value: "heading", label: "editor.opt.heading" },
        { value: "body", label: "editor.opt.body" },
        { value: "note", label: "editor.opt.note" },
      ],
    },
    {
      key: "align",
      label: "editor.opt.align",
      kind: "choice",
      default: "left",
      choices: [
        { value: "left", label: "editor.opt.left" },
        { value: "center", label: "editor.opt.center" },
        { value: "right", label: "editor.opt.right" },
      ],
    },
  ],
  Component: TextTile,
};
