import { AppNotFound } from "@/components/app/v2/screens/not-found/app-not-found";

/** APP-545 QA M4: not-found for the App segment. v2 shell → v2 empty state; v1 → a plain message with a link to Hoje. */
export default function AppSegmentNotFound() {
  return <AppNotFound />;
}
