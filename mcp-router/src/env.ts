export interface Env {
  CACHE: KVNamespace;

  GITHUB_OWNER: string;
  GITHUB_REPO: string;
  GITHUB_WORKFLOW_FILE: string;
  GITHUB_DEFAULT_REF: string;

  MCP_SHARED_SECRET?: string;
  GITHUB_TOKEN?: string;
  PEXELS_API_KEY?: string;
  PIXABAY_API_KEY?: string;
  UNSPLASH_ACCESS_KEY?: string;
  NASA_API_KEY?: string;
  EUROPEANA_API_KEY?: string;
  HF_TOKEN?: string;
}
