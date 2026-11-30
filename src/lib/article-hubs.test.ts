import { describe, expect, it } from "vitest";
import { articleHubBanner } from "./article-hubs";

const VA = "virtual-assistant-jobs-where-to-find-and-how-to-land-one-1";
const job = (title: string) => ({ englishTitle: title });

describe("article -> hub block (S1)", () => {
  it("points the VA guide to the customer-service hub with its live count", () => {
    const b = articleHubBanner(VA, [job("Airline Customer Service Specialist"), job("Retail Customer Support Specialist"), job("Executive Assistant"), job("Software Engineer")]);
    expect(b).toMatchObject({ count: 2, href: "/jobs/role/customer-service", messageKey: "hubBannerVa" });
  });

  it("shows nothing when the hub has no open role", () => {
    expect(articleHubBanner(VA, [job("Software Engineer"), job("Executive Assistant")])).toBeNull();
  });

  it("shows nothing for an article without a hub", () => {
    expect(articleHubBanner("is-outlier-legit-pay-and-alternatives", [job("Executive Assistant")])).toBeNull();
  });
});
