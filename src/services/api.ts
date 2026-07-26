import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

// Helper function to save data to cache
async function saveToCache(key: string, data: any) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error(`[Cache] Failed to save ${key}:`, error);
  }
}

// Helper function to load data from cache
async function loadFromCache(key: string) {
  try {
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error(`[Cache] Failed to load ${key}:`, error);
    return null;
  }
}

export const api = {
  // Cache helpers
  saveToCache,
  loadFromCache,

  // Health and connection
  health() {
    return request('/api/health');
  },
  checkConnection() {
    return checkConnection();
  },

  // Auth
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
  async logout() {
    return request('/api/auth/logout', {
      method: 'POST',
    });
  },
  async changePassword(currentPassword: string, newPassword: string) {
    return request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  // Farmers
  async getFarmers() {
    try {
      const data = await request('/api/farmers');
      // Cache the data for offline use
      if (data && Array.isArray(data)) {
        await saveToCache('@farmers_data', data);
      }
      return data;
    } catch (error) {
      // Try to return cached data
      const cached = await loadFromCache('@farmers_data');
      if (cached) {
        console.log('[API] Returning cached farmers data');
        return cached;
      }
      throw error;
    }
  },
  async getFarmerById(id: string) {
    return request(`/api/farmers/${id}`);
  },
  async createFarmer(payload: any) {
    const data = await request('/api/farmers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    // Invalidate cache after creation
    await saveToCache('@farmers_data', null);
    return data;
  },
  async updateFarmer(id: string, payload: any) {
    const data = await request(`/api/farmers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    // Invalidate cache after update
    await saveToCache('@farmers_data', null);
    return data;
  },
  async deleteFarmer(id: string) {
    const data = await request(`/api/farmers/${id}`, {
      method: 'DELETE',
    });
    // Invalidate cache after deletion
    await saveToCache('@farmers_data', null);
    return data;
  },
  async getFarmerStats() {
    return request('/api/farmers/stats');
  },

  // Visits
  async getVisits(params?: { farmerId?: string; status?: string; startDate?: string; endDate?: string }) {
    try {
      const queryParams = new URLSearchParams();
      if (params?.farmerId) queryParams.append('farmerId', params.farmerId);
      if (params?.status) queryParams.append('status', params.status);
      if (params?.startDate) queryParams.append('startDate', params.startDate);
      if (params?.endDate) queryParams.append('endDate', params.endDate);
      
      const url = `/api/visits${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
      const data = await request(url);
      
      // Cache the data for offline use
      if (data && Array.isArray(data)) {
        await saveToCache('@visits_data', data);
      }
      return data;
    } catch (error) {
      // Try to return cached data
      const cached = await loadFromCache('@visits_data');
      if (cached) {
        console.log('[API] Returning cached visits data');
        return cached;
      }
      throw error;
    }
  },
  async getVisitById(id: string) {
    return request(`/api/visits/${id}`);
  },
  async createVisit(payload: any) {
    const data = await request('/api/visits', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    // Invalidate cache after creation
    await saveToCache('@visits_data', null);
    return data;
  },
  async updateVisit(id: string, payload: any) {
    const data = await request(`/api/visits/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    // Invalidate cache after update
    await saveToCache('@visits_data', null);
    return data;
  },
  async deleteVisit(id: string) {
    const data = await request(`/api/visits/${id}`, {
      method: 'DELETE',
    });
    // Invalidate cache after deletion
    await saveToCache('@visits_data', null);
    return data;
  },
  async getVisitStats(params?: { startDate?: string; endDate?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    
    const url = `/api/visits/stats${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    return request(url);
  },

  // Dashboard
  async getDashboardStats(params?: { startDate?: string; endDate?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    
    const url = `/api/dashboard/stats${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    return request(url);
  },
  async getRecentActivities(limit: number = 10) {
    return request(`/api/dashboard/activities?limit=${limit}`);
  },
  async getUpcomingVisits(limit: number = 5) {
    return request(`/api/dashboard/upcoming?limit=${limit}`);
  },

  // Reports
  async getReports(params?: { type?: string; startDate?: string; endDate?: string }) {
    const queryParams = new URLSearchParams();
    if (params?.type) queryParams.append('type', params.type);
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    
    const url = `/api/reports${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    return request(url);
  },
  async generateReport(params: { type: 'daily' | 'weekly' | 'monthly' | 'custom'; startDate?: string; endDate?: string }) {
    return request('/api/reports/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },
  async getReportById(id: string) {
    return request(`/api/reports/${id}`);
  },
  async exportReport(id: string, format: 'pdf' | 'excel' | 'csv') {
    return request(`/api/reports/${id}/export`, {
      method: 'POST',
      body: JSON.stringify({ format }),
    });
  },

  // Notifications
  async getNotifications(params?: { read?: boolean; limit?: number }) {
    const queryParams = new URLSearchParams();
    if (params?.read !== undefined) queryParams.append('read', String(params.read));
    if (params?.limit) queryParams.append('limit', String(params.limit));
    
    const url = `/api/notifications${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    return request(url);
  },
  async markNotificationRead(id: string) {
    return request(`/api/notifications/${id}/read`, {
      method: 'PUT',
    });
  },
  async markAllNotificationsRead() {
    return request('/api/notifications/read-all', {
      method: 'PUT',
    });
  },
  async deleteNotification(id: string) {
    return request(`/api/notifications/${id}`, {
      method: 'DELETE',
    });
  },
  async updateNotificationSettings(settings: any) {
    return request('/api/notifications/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },

  // Admin
  async getAdminUsers() {
    return request('/api/admin/users');
  },
  async getAdminUser(id: string) {
    return request(`/api/admin/users/${id}`);
  },
  async updateAdminUser(id: string, payload: any) {
    return request(`/api/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async deleteAdminUser(id: string) {
    return request(`/api/admin/users/${id}`, {
      method: 'DELETE',
    });
  },
  async getSystemStats() {
    return request('/api/admin/stats');
  },

  // Sync
  async syncData(payload: any) {
    return request('/api/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async getSyncStatus() {
    return request('/api/sync/status');
  },

  // User Profile
  async getProfile() {
    return request('/api/profile');
  },
  async updateProfile(payload: any) {
    return request('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  async uploadProfileImage(imageData: FormData) {
    return request('/api/profile/image', {
      method: 'POST',
      body: imageData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
};

// Helper function to get query parameters for date ranges
export function getDateRangeParams(range: 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom', customStart?: Date, customEnd?: Date) {
  const now = new Date();
  let startDate: Date;
  let endDate: Date;

  switch (range) {
    case 'today':
      startDate = new Date(now);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);
      break;
    case 'week':
      const day = now.getDay();
      startDate = new Date(now);
      startDate.setDate(now.getDate() - day);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + 6);
      endDate.setHours(23, 59, 59, 999);
      break;
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      break;
    case 'quarter':
      const quarter = Math.floor(now.getMonth() / 3);
      startDate = new Date(now.getFullYear(), quarter * 3, 1);
      endDate = new Date(now.getFullYear(), quarter * 3 + 3, 0);
      break;
    case 'year':
      startDate = new Date(now.getFullYear(), 0, 1);
      endDate = new Date(now.getFullYear(), 11, 31);
      break;
    case 'custom':
      if (!customStart || !customEnd) {
        throw new Error('Custom date range requires start and end dates');
      }
      startDate = customStart;
      endDate = customEnd;
      break;
    default:
      throw new Error('Invalid date range');
  }

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
  };
}

export default api;