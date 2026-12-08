import { describe, expect, it } from "vitest";
import { driveLink, externalLink, shareableCatalogue } from "@/lib/crm/catalogue-links";

describe("external catalogue links", () => {
  const driveUrl = "https://drive.google.com/file/d/example/view?usp=sharing";
  it("accepts only permitted URL forms", () => {
    expect(driveLink.safeParse(driveUrl).success).toBe(true);
    expect(driveLink.safeParse("https://drive.google.com.attacker.example/file").success).toBe(false);
    for (const url of ["junk", "javascript:alert(1)", "http://example.test/file", "https://name@example.test/path"]) {
      expect(externalLink.safeParse(url).success).toBe(false);
    }
  });
  it("requires explicit share approval and preserves the exact link", () => {
    const row = { id: "catalogue", name: "Example", archived: false, active: true, driveUrl };
    expect(shareableCatalogue(row)).toBeUndefined();
    expect(shareableCatalogue({ ...row, approvedForSharing: true, archived: true })).toBeUndefined();
    expect(shareableCatalogue({ ...row, approvedForSharing: true, active: false })).toBeUndefined();
    expect(shareableCatalogue({ ...row, approvedForSharing: true })?.url).toBe(driveUrl);
  });
});
