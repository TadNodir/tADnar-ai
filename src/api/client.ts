import type {
  CreateProjectRequest,
  Project,
  ProjectCreateResponse,
  RenderRequest,
  RefineRequest,
  GenerateRequest,
  VariationRequest,
  JobStatusResponse,
  UploadResponse,
} from "@/types/api";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const ADMIN_API_KEY = (import.meta.env.VITE_ADMIN_API_KEY || "").trim();

type ApiError = Error & { status?: number };

const buildError = async (response: Response, fallbackMessage: string) => {
  const errorData = await response.json().catch(() => ({}));
  const error = new Error(errorData.error || fallbackMessage) as ApiError;
  error.status = response.status;
  return error;
};

const withAdminHeader = (headers: Record<string, string> = {}) => {
  if (!ADMIN_API_KEY) return headers;
  return { ...headers, "X-API-Key": ADMIN_API_KEY };
};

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

export async function resolveBusiness(query: string): Promise<ResolvedBusiness> {
  const response = await fetch(`${API_BASE_URL}/resolve?q=${encodeURIComponent(query)}`);
  if (!response.ok) {
    throw await buildError(response, "Failed to resolve business");
  }
  return response.json();
}

export async function createProject(payload: CreateProjectRequest): Promise<ProjectCreateResponse> {
  const response = await fetch(`${API_BASE_URL}/projects`, {
    method: "POST",
    headers: withAdminHeader({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to create project");
  }
  return response.json();
}

export async function getProject(projectId: string): Promise<Project> {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}`, {
    headers: withAdminHeader(),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to load project");
  }
  return response.json();
}

export async function listSegments(projectId: string) {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/segments`, {
    headers: withAdminHeader(),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to load segments");
  }
  return response.json() as Promise<{ project_id: string; segments: Project["segments"] }>;
}

export async function generateProject(projectId: string, payload?: GenerateRequest) {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/generate`, {
    method: "POST",
    headers: withAdminHeader({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload ?? {}),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to generate segments");
  }
  return response.json() as Promise<{ job_id?: string } | Record<string, unknown>>;
}

export async function refineSegment(projectId: string, segmentIndex: number, payload: RefineRequest) {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/segments/${segmentIndex}/refine`, {
    method: "POST",
    headers: withAdminHeader({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to refine segment");
  }
  return response.json() as Promise<{ job_id?: string } | Record<string, unknown>>;
}

export async function newVariation(projectId: string, payload?: VariationRequest) {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/variation`, {
    method: "POST",
    headers: withAdminHeader({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload ?? {}),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to create new variation");
  }
  return response.json() as Promise<{ job_id?: string } | Record<string, unknown>>;
}

export async function renderProject(projectId: string, payload: RenderRequest) {
  const response = await fetch(`${API_BASE_URL}/projects/${projectId}/render`, {
    method: "POST",
    headers: withAdminHeader({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to render project");
  }
  return response.json() as Promise<{ job_id?: string } | Record<string, unknown>>;
}

export async function getJob(jobId: string): Promise<JobStatusResponse> {
  const response = await fetch(`${API_BASE_URL}/jobs/${jobId}`, {
    headers: withAdminHeader(),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to get job status");
  }
  return response.json();
}

export async function cancelJob(jobId: string) {
  const response = await fetch(`${API_BASE_URL}/jobs/${jobId}/cancel`, {
    method: "POST",
    headers: withAdminHeader(),
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to cancel job");
  }
  return response.json() as Promise<{ id: string; status: string; cancelled: boolean }>;
}

export async function uploadAsset(kind: "logo" | "music" | "voiceover", file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("kind", kind);
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/assets/upload`, {
    method: "POST",
    headers: withAdminHeader(),
    body: formData,
  });
  if (!response.ok) {
    throw await buildError(response, "Failed to upload asset");
  }
  return response.json();
}

export async function listAssets(kind?: "logo" | "music" | "voiceover") {
  const url = new URL(`${API_BASE_URL}/assets/list`);
  if (kind) url.searchParams.set("kind", kind);
  const response = await fetch(url.toString(), { headers: withAdminHeader() });
  if (!response.ok) {
    throw await buildError(response, "Failed to list assets");
  }
  return response.json() as Promise<{ assets: string[] }>;
}

export const toMediaUrl = (path?: string | null) => {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (!API_BASE_URL) return path;
  const normalized = path.replace(/^\/+/, "");
  return `${API_BASE_URL}/${normalized}`;
};
