import { notFound } from "next/navigation";
import { KitV2 } from "@/components/app/v2/kit/kit-v2";

/**
 * Development-only component kit for the SOJI App (APP-022/023, v2 APP-510): every library piece in one page, to check
 * light/dark and widths. Sample values are invented and labelled; this page answers 404 in production.
 */
export default function Kit() {
  if (process.env.NODE_ENV === "production") notFound();
  return <KitV2 />;
}
