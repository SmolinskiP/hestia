// "Glass": frosted panels over a soft colour field, rounded and quiet.
import type { Theme } from "..";
import "./glass.css";

export const glass: Theme = {
  id: "glass",
  label: "Glass",
  typeCps: 0,
  switchCoverMs: 160,
  backdrop: ["bd-field", "bd-blob-a", "bd-blob-b", "bd-blob-c", "bd-veil"],
  bootTitle: "Home Assistant",
};
