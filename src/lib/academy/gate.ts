import { notFound } from "next/navigation";
import { getAcademySettings } from "./settings";

/** The Academy ships switched off: only a signed-in admin can open any of its pages until `academy_enabled` is "true". */
export async function academyVisible(): Promise<boolean> {
  if ((await getAcademySettings()).enabled) return true;
  try {
    const { auth } = await import("@/auth");
    return !!(await auth())?.user;
  } catch {
    return false;
  }
}

export async function isAdminSession(): Promise<boolean> {
  try {
    const { auth } = await import("@/auth");
    return !!(await auth())?.user;
  } catch {
    return false;
  }
}

/** Buying needs the owner to have approved the legal texts; until then only a signed-in admin can pay (to test the flow). */
export async function canBuyAcademy(): Promise<boolean> {
  return (await getAcademySettings()).legalApproved || (await isAdminSession());
}

export async function requireAcademy() {
  if (!(await academyVisible())) notFound();
}
