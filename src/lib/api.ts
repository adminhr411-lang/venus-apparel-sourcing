/** Vercel serves the frontend and serverless /api routes on the same origin. */
export async function apiRequest(path: string, options: RequestInit = {}): Promise<Response> {
  return fetch(`${import.meta.env.VITE_API_BASE_URL || ''}${path}`, options);
}

export async function apiJson<T = unknown>(response: Response): Promise<T> {
  const text = await response.text();
  try { return JSON.parse(text) as T; }
  catch { throw new Error(response.status === 404 ? 'The API endpoint was not found. Check that the api/ folder is included in your Vercel deployment.' : 'The server returned an invalid response. Please try again.'); }
}
