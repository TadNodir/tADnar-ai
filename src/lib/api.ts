const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export type ResolvedBusiness = {
  source: string;
  query: string;
  picked: {
    name: string;
    website: string;
    domain: string;
    description?: string | null;
    category?: string | null;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    rating?: number | null;
    reviews?: number | null;
    confidence: "high" | "medium";
  };
};

export type Job = {
  id: string;
  inputMode: "query" | "prompt";
  query?: string | null;
  resolvedBusiness?: ResolvedBusiness | null;
  finalPrompt: string;
  aspect_ratio: "16:9";
};

export type VideoJobStatus = {
  jobId: string;
  status: "queued" | "running" | "done" | "failed";
  videoUrl?: string;
  error?: string;
  inputMode?: "query" | "prompt";
  query?: string | null;
  resolvedBusiness?: ResolvedBusiness | null;
  finalPrompt?: string;
  aspect_ratio?: "16:9";
};

type ApiError = Error & { status?: number };

const buildError = async (response: Response, fallbackMessage: string) => {
  const errorData = await response.json().catch(() => ({}));
  const error = new Error(errorData.error || fallbackMessage) as ApiError;
  error.status = response.status;
  return error;
};

export async function resolveBusiness(query: string): Promise<ResolvedBusiness> {
  const response = await fetch(`${API_BASE_URL}/v2/resolve?q=${encodeURIComponent(query)}`);

  if (!response.ok) {
    throw await buildError(response, `Failed to resolve business: ${response.status}`);
  }

  return response.json();
}

export async function createJobFromQuery(query: string): Promise<Job> {
  const response = await fetch(`${API_BASE_URL}/jobs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });

  if (!response.ok) {
    throw await buildError(response, `Failed to create job: ${response.status}`);
  }

  const data = await response.json();
  if (!data.id && data.jobId) {
    data.id = data.jobId;
  }
  return data;
}

export async function createJobFromPrompt(prompt: string): Promise<Job> {
  const response = await fetch(`${API_BASE_URL}/jobs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    throw await buildError(response, `Failed to create job: ${response.status}`);
  }

  const data = await response.json();
  if (!data.id && data.jobId) {
    data.id = data.jobId;
  }
  return data;
}

export async function getJobStatus(jobId: string): Promise<VideoJobStatus> {
  const response = await fetch(`${API_BASE_URL}/jobs/${jobId}`);

  if (!response.ok) {
    throw await buildError(response, `Failed to get job status: ${response.status}`);
  }

  return response.json();
}
