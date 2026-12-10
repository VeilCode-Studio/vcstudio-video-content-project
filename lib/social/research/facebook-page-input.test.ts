import { describe, expect, it } from "vitest";
import {
  facebookPageLookupQuery,
  facebookPageCandidateUrl,
} from "./facebook-page-input";
describe("Facebook Page lookup input", () => {
  it.each([
    "https://www.facebook.com/VeilCodeStudio?mibextid=tracking",
    "facebook.com/VeilCodeStudio/",
    "https://m.facebook.com/VeilCodeStudio",
    "@VeilCodeStudio",
    "VeilCodeStudio",
  ])("extracts a search term without fetching %s", (input) => {
    expect(facebookPageLookupQuery(input)).toEqual({
      query: "VeilCodeStudio",
      id: null,
    });
  });
  it("accepts display names and numeric Page link formats", () => {
    expect(facebookPageLookupQuery("  Clear Work Studio  ")).toEqual({
      query: "Clear Work Studio",
      id: null,
    });
    for (const link of [
      "12345",
      "https://facebook.com/12345",
      "https://facebook.com/profile.php?id=12345",
      "https://facebook.com/pages/Studio/12345",
      "https://facebook.com/people/Studio/12345",
      "https://facebook.com/Studio-Page-12345",
    ])
      expect(facebookPageLookupQuery(link)).toEqual({
        query: "12345",
        id: "12345",
      });
  });
  it.each([
    "https://facebook.com.evil.test/Studio",
    "https://evil.test/Studio",
    "https://user:secret@facebook.com/Studio",
    "https://facebook.com:8443/Studio",
    "http://facebook.com/Studio",
    "https://facebook.com/share/v/opaque",
    "https://facebook.com/Studio/posts/12",
    "https://facebook.com/reel/12",
    "https://facebook.com/groups/123",
    "https://facebook.com/people/Person/not-an-id",
    "https://facebook.com/%2F..%2Fprivate",
    "javascript:alert(1)",
    "https://facebook.com/",
    "https://facebook.com/profile.php?id=bad",
  ])("rejects unsafe/ambiguous link %s", (input) => {
    expect(() => facebookPageLookupQuery(input)).toThrow();
  });
});

it("uses only sanitized Facebook display links and falls back for profile.php/unsafe URLs", () => {
  expect(
    facebookPageCandidateUrl(
      "123",
      "https://facebook.com/Studio?token=private#secret",
    ),
  ).toBe("https://www.facebook.com/Studio");
  for (const link of [
    "https://evil.test/Studio",
    "https://user:secret@facebook.com/Studio",
    "https://facebook.com/profile.php?id=123",
  ]) {
    expect(facebookPageCandidateUrl("123", link)).toBe(
      "https://www.facebook.com/123",
    );
  }
});
