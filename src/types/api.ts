export type SegmentStatus = "queued" | "running" | "done" | "failed";

export type Segment = {
  index: number;
  beat: "hook" | "solution" | "proof" | "cta";
  duration_seconds: number;
  seed: number;
  prompt: string;
  status: SegmentStatus;
  clip_path?: string | null;
  last_error?: string | null;
};

export type Project = {
  id: string;
  created_at: number;
  updated_at: number;
  name: string;
  duration_seconds: number;
  base_seed: number;
  company_name: string;
  website: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  address_source?: "knowledge_graph" | null;
  offer_headline?: string | null;
  offer_benefits?: string | null;
  offer_cta?: string | null;
  visual_style?: string | null;
  segments: Segment[];
  jobs?: Record<string, SegmentStatus>;
};

export type CreateProjectRequest = {
  name: string;
  duration_seconds: number;
  base_seed?: number | null;
  company_name: string;
  website: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  address_source?: "knowledge_graph" | null;
  offer_headline?: string | null;
  offer_benefits?: string | null;
  offer_cta?: string | null;
  visual_style?: string | null;
};

export type ProjectCreateResponse = {
  project_id: string;
  segment_count: number;
};

export type RenderRequest = {
  banner_headline?: string | null;
  banner_cta?: string | null;
  logo_path?: string | null;
  crossfade_sec?: number | null;
  keep_generated_audio?: boolean | null;
  music_path?: string | null;
  voiceover_path?: string | null;
  dry_run?: boolean | null;
};

export type RefineRequest = {
  prompt_delta: string;
  dry_run?: boolean | null;
};

export type GenerateRequest = {
  force?: boolean | null;
  dry_run?: boolean | null;
};

export type VariationRequest = {
  new_base_seed?: number | null;
  dry_run?: boolean | null;
};

export type JobStatusResponse = {
  jobId: string;
  status: SegmentStatus;
  jobType?: string | null;
  projectId?: string | null;
  segmentIndex?: number | null;
  outputPath?: string | null;
  error?: string | null;
};

export type UploadResponse = {
  path: string;
  filename: string;
  content_type?: string | null;
};
