import { describe, expect, it } from "vitest";
import { fullText, jsonPath, parseDoc, pickText } from "../src/net/web";

describe("web documents", () => {
  const quote = parseDoc(JSON.stringify({ title: "DIGNITY", quote: "“Q” —SENECA", description: "Long text", date: 5 }));
  it("picks a JSON field by path", () => {
    expect(pickText(quote, "quote")).toBe("“Q” —SENECA");
    expect(jsonPath({ items: [{ title: "a" }] }, "items.0.title")).toBe("a");
    expect(pickText(quote, "missing")).toBe("");
  });
  it("shows the title, the field, then the other texts", () => {
    expect(fullText(quote, "quote")).toEqual({ title: "DIGNITY", parts: ["“Q” —SENECA", "Long text"] });
  });
  it("shows a JSON document whole when no field is set", () => {
    expect(pickText(parseDoc('{"a":1}'), "")).toBe('{"a":1}');
  });
  it("takes plain text whole", () => {
    expect(pickText(parseDoc("  hello  "), "x")).toBe("hello");
  });
});

import { feedUrls } from "../src/tiles/rss";
describe("feed addresses", () => {
  it("splits on spaces, commas and lines and drops what is not a web address", () => {
    expect(feedUrls("https://a.pl/feed, https://b.pl/rss\nfoo https://a.pl/feed")).toEqual(["https://a.pl/feed", "https://b.pl/rss"]);
    expect(feedUrls("").length).toBe(3);
  });
});
