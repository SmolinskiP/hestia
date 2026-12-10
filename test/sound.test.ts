import { describe, expect, it } from "vitest";
import { fileUrl } from "../src/sound";

describe("fileUrl", () => {
  it("turns Wallpaper Engine paths into file URLs", () => {
    expect(fileUrl(String.raw`C:\Sounds\my set\select.ogg`)).toBe("file:///C:/Sounds/my%20set/select.ogg");
    expect(fileUrl("C:/Sounds/a%20b/boot.wav")).toBe("file:///C:/Sounds/a%20b/boot.wav");
    expect(fileUrl(String.raw`D:\#1\tab.mp3`)).toBe("file:///D:/%231/tab.mp3");
  });
});
