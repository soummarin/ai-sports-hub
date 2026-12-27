import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { getAiConfig } from "./openrouter.server";

const fetchAiStatus = createServerFn({ method: "GET" }).handler(() => {
  const config = getAiConfig();
  return config ? { available: true as const, model: config.model } : { available: false as const };
});

export const aiStatusQuery = queryOptions({
  queryKey: ["ai-status"],
  queryFn: () => fetchAiStatus(),
  staleTime: 5 * 60_000,
});
