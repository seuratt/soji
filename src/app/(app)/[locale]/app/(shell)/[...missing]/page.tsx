import { notFound } from "next/navigation";

/** APP-545 QA M4: an unknown path inside the App renders the App's own not-found (inside the shell), not the global 404. */
export default function MissingAppPage() {
  notFound();
}
