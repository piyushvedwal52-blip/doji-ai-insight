import { createFileRoute, notFound } from "@tanstack/react-router";

// Match unknown browser paths so they also pass through the root sign-in gate.
export const Route = createFileRoute("/$")({
  beforeLoad: () => { throw notFound(); },
});