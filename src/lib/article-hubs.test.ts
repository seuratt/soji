import { describe, expect, it } from "vitest";
import { articleHubBanner } from "./article-hubs";

const VA = "virtual-assistant-jobs-where-to-find-and-how-to-land-one-1";
const job = (title: string) => ({ englishTitle: title });

describe("article -> hub block (S1)", () => {
  it("shows the live count and the hub path for a mapped article", () => {
    const b = articleHubBanner(VA, [job("Airline Customer Service Specialist"), job("Executive Assistant"), job("Software Engineer")]);
    expect(b).toMatchObject({ count: 2, href: "/jobs/role/virtual-assistant", messageKey: "hubBannerVa" });
  });

  it("shows nothing when the hub has no open role", () => {
    expect(articleHubBanner(VA, [job("Software Engineer")])).toBeNull();
  });

  it("shows nothing for an article without a hub", () => {
    expect(articleHubBanner("is-outlier-legit-pay-and-alternatives", [job("Executive Assistant")])).toBeNull();
  });
});
