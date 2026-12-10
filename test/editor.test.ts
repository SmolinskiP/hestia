import { beforeEach, describe, expect, it } from "vitest";
import { config } from "../src/app";
import { normalizeConfig } from "../src/config/model";
import { targetLabel, targets } from "../src/config/targets";
import { addView, deleteView, moveTile, setColumns } from "../src/editor/ops";
import { beginEdit, canUndo, cancelEdit, draft, editedBoard, undo } from "../src/editor/state";

const cfg = () =>
  normalizeConfig({
    boards: [
      { id: "a", name: "A", views: [{ id: "v1", name: "One", sections: [{ id: "s1", tiles: [{ id: "t1" }, { id: "t2" }] }, { id: "s2", tiles: [{ id: "t3" }] }] }] },
      { id: "b", name: "B", views: [{ id: "w1", name: "Two" }] },
    ],
  });

beforeEach(() => {
  cancelEdit();
  config.value = cfg();
  beginEdit();
});

const tiles = (s: string) => editedBoard.value!.views[0].sections.find(x => x.id === s)!.tiles.map(t => t.id);

describe("editor", () => {
  it("moves a tile between sections and undoes it", () => {
    moveTile({ view: "v1", section: "s1", tile: "t1" }, "s2", null);
    expect(tiles("s1")).toEqual(["t2"]);
    expect(tiles("s2")).toEqual(["t3", "t1"]);
    moveTile({ view: "v1", section: "s2", tile: "t1" }, "s2", "t3");
    expect(tiles("s2")).toEqual(["t1", "t3"]);
    undo();
    undo();
    expect(tiles("s1")).toEqual(["t1", "t2"]);
    expect(canUndo.value).toBe(false);
  });

  it("never deletes the last view and leaves the saved config alone", () => {
    deleteView("v1");
    expect(editedBoard.value!.views).toHaveLength(1);
    const id = addView();
    deleteView("v1");
    expect(editedBoard.value!.views.map(v => v.id)).toEqual([id]);
    expect(config.value!.boards[0].views[0].id).toBe("v1");
    expect(draft.value).not.toBe(config.value);
  });

  it("keeps section spans when the column count goes down and back", () => {
    config.value = normalizeConfig({ boards: [{ id: "a", columns: 4, views: [{ id: "v1", sections: [{ id: "s1", span: 3 }] }] }] });
    cancelEdit();
    beginEdit();
    setColumns(-3);
    setColumns(-1);
    expect(editedBoard.value!.columns).toBe(0);
    expect(editedBoard.value!.views[0].sections[0].span).toBe(3);
  });

  it("lists navigation targets", () => {
    const c = cfg();
    const t = targets(c.boards, c.boards[0]);
    expect(t.map(x => x.value)).toEqual(["view:v1", "board:b"]);
    expect(targetLabel(c.boards, c.boards[0], "board:b")).toBe("B");
  });
});
