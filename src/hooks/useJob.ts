import { useQuery } from "@tanstack/react-query";
import { getJob } from "@/api/client";

export const jobKeys = {
  all: ["jobs"] as const,
  detail: (jobId: string) => [...jobKeys.all, jobId] as const,
};

export function useJob(jobId?: string | null, poll = true) {
  return useQuery({
    queryKey: jobId ? jobKeys.detail(jobId) : jobKeys.all,
    queryFn: () => {
      if (!jobId) throw new Error("Missing job id");
      return getJob(jobId);
    },
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      if (!poll) return false;
      const data = query.state.data;
      if (!data) return 2000;
      return data.status === "queued" || data.status === "running" ? 2000 : false;
    },
  });
}
