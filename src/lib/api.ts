const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export interface Job {
  jobId: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  videoUrl?: string;
  error?: string;
}

export interface CreateJobRequest {
  prompt: string;
  aspect_ratio: '16:9';
  duration: 10 | 30 | 60 | 120;
}

export async function createJob(data: CreateJobRequest): Promise<Job> {
  const response = await fetch(`${API_BASE_URL}/jobs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Failed to create job: ${response.status}`);
  }

  return response.json();
}

export async function getJobStatus(jobId: string): Promise<Job> {
  const response = await fetch(`${API_BASE_URL}/jobs/${jobId}`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Failed to get job status: ${response.status}`);
  }

  return response.json();
}
