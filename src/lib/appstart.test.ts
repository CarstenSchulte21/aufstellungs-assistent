import { describe, expect, it } from "vitest";
import { istAppStart } from "./appstart";

describe("istAppStart", () => {
  const host = "app.example.org";
  it("is a start without a referrer, from another site, after login, or with a broken value", () => {
    expect(istAppStart(null, host)).toBe(true);
    expect(istAppStart("https://mail.example.com/inbox", host)).toBe(true);
    expect(istAppStart(`https://${host}/login`, host)).toBe(true);
    expect(istAppStart("kaputt", host)).toBe(true);
  });
  it("is no start when coming from a page of the app", () => {
    expect(istAppStart(`https://${host}/spieltage`, host)).toBe(false);
    expect(istAppStart(`https://${host}/`, host)).toBe(false);
  });
});
