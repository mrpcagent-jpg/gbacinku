import { Platform } from 'react-native';

function getCandidateUrls() {
  const configuredUrl = process.env.EXPO_PUBLIC_BACKEND_URL?.trim();
  const urls = [] as string[];

  if (configuredUrl) urls.push(configuredUrl);

  urls.push('http://192.168.0.128:4000');

  if (Platform.OS === 'android') {
    urls.push('http://10.0.2.2:4000');
  }

  urls.push('http://localhost:4000');
  urls.push('http://127.0.0.1:4000');

  return [...new Set(urls)];
}

async function request(path: string, options: RequestInit = {}) {
  const urls = getCandidateUrls();
  let lastError: any = null;

  for (const baseUrl of urls) {
    const targetUrl = `${baseUrl.replace(/\/$/, '')}${path}`;

    try {
      console.log(`[API] Attempting ${options.method || 'GET'} ${targetUrl}`);

      const headers = new Headers(options.headers || {});
      if (!headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }

      const response = await fetch(targetUrl, {
        headers,
        ...options,
      });

      const text = await response.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }

      if (!response.ok) {
        const errorMsg = data?.error || data?.message || `HTTP ${response.status}`;
        console.error(`[API] Server responded with error from ${targetUrl}: ${errorMsg}`);
        lastError = new Error(errorMsg);
        continue;
      }

      console.log(`[API] Connected successfully to ${targetUrl}`);
      return data;
    } catch (error: any) {
      lastError = error;
      console.error(`[API] Connection failed for ${targetUrl}: ${error.message}`);
    }
  }

  throw lastError || new Error('Unable to connect to server');
}

async function checkConnection() {
  try {
    const result = await request('/api/health');
    console.log('[API] Connection status: connected to server');
    return result;
  } catch (error) {
    console.error('[API] Connection status: not connected to server');
    throw error;
  }
}

export const api = {
  health() {
    return request('/api/health');
  },
  checkConnection() {
    return checkConnection();
  },
  async login(email: string, password: string) {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  async register(email: string, password: string, displayName?: string, role?: string) {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName, role }),
    });
  },
  async getFarmers() {
    return request('/api/farmers');
  },
  async getAdminUsers() {
    return request('/api/admin/users');
  },
  async getFarmerById(id: string) {
    return request(`/api/farmers/${id}`);
  },
  async createFarmer(payload: any) {
    return request('/api/farmers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async updateFarmer(id: string, payload: any) {
    return request(`/api/farmers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async deleteFarmer(id: string) {
    return request(`/api/farmers/${id}`, {
      method: 'DELETE',
    });
  },
};
