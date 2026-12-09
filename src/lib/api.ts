/** Vercel serves the frontend and serverless /api routes on the same origin. */
export async function apiRequest(path: string, options: RequestInit = {}): Promise<Response> {
  const url = `${import.meta.env.VITE_API_BASE_URL || ''}${path}`;
  const isRead = !options.method || options.method.toUpperCase() === 'GET';
  for (let attempt = 0; attempt < (isRead ? 2 : 1); attempt++) {
    try {
      const response = await fetch(url, options);
      if (isRead && attempt === 0 && [502, 503, 504].includes(response.status)) {
        await new Promise(resolve => setTimeout(resolve, 650));
        continue;
      }
      return response;
    } catch (err) {
      if (!isRead || attempt > 0) throw new Error('Could not connect to the server. Check your connection and try again.');
      await new Promise(resolve => setTimeout(resolve, 650));
    }
  }
  throw new Error('Could not connect to the server. Please try again.');
}

export async function apiJson<T = unknown>(response: Response): Promise<T> {
  const text = await response.text();
  try { return JSON.parse(text) as T; }
  catch { throw new Error(response.status === 404 ? 'The API endpoint was not found. Check that the api/ folder is included in your Vercel deployment.' : 'The server returned an invalid response. Please try again.'); }
}
