import { describe, expect, it } from "vitest";
import { supabasePasswordProblem } from "./supabase-auth";
import { safeAuthNext } from "./auth-helpers";
import { requireLocalHttp } from "@/lib/supabase/env";

describe("Supabase Auth redirects", () => {
  it("accepts only internal App and Academy destinations", () => {
    for (const path of ["/app", "/pt/app/settings?tab=profile", "/es/academy/me#course"]) expect(safeAuthNext(path)).toBe(path);
    for (const path of ["https://other.test/app", "//other.test/app", "/app//other.test", "/app/%2e%2e/jobs", "/app/%2fother", "/app/%255cother", "/academy\\..\\jobs", "/app\n", "/jobs"]) expect(safeAuthNext(path)).toBeNull();
  });

  it("rejects remote or ambiguous local service URLs", () => {
    expect(requireLocalHttp("http://127.0.0.1:54321")).toBe("http://127.0.0.1:54321");
    for (const url of ["https://project.supabase.co", "http://127.0.0.1.example.test", "http://name@localhost", "http://localhost/service"]) expect(() => requireLocalHttp(url)).toThrow();
  });
});

it("observes the provider's password limit in bytes without changing the legacy rules", () => {
  expect(supabasePasswordProblem("Aa1!".repeat(18))).toBeNull();
  expect(supabasePasswordProblem("Aa1!".repeat(18) + "x")).toBe("too_long");
  expect(supabasePasswordProblem("Aa1!" + "é".repeat(35))).toBe("too_long");
  expect(supabasePasswordProblem("Aa1!")).toBe("too_short");
});
