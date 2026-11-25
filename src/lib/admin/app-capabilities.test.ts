import { describe, expect, it } from "vitest";
import { bootstrapAdminEmails } from "./app-capabilities";

const env = (o: Record<string, string>) => o as unknown as NodeJS.ProcessEnv;

describe("bootstrapAdminEmails", () => {
  it("uses the explicit list, normalised and without duplicates", () => {
    expect(bootstrapAdminEmails(env({ APP_ADMIN_BOOTSTRAP_EMAILS: " A@x.test, a@x.test ,b@x.test,bad", ADMIN_EMAIL: "owner@x.test" }))).toEqual(["a@x.test", "b@x.test"]);
  });
  it("falls back to the site owner when the list is missing or blank", () => {
    expect(bootstrapAdminEmails(env({ ADMIN_EMAIL: "Owner@x.test" }))).toEqual(["owner@x.test"]);
    expect(bootstrapAdminEmails(env({ APP_ADMIN_BOOTSTRAP_EMAILS: "  ", ADMIN_EMAIL: "owner@x.test" }))).toEqual(["owner@x.test"]);
  });
  it("grants no one when neither is set", () => {
    expect(bootstrapAdminEmails(env({}))).toEqual([]);
  });
});
