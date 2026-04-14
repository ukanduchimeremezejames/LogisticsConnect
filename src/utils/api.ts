import { projectId, publicAnonKey } from './supabase/info';

const API_BASE_URL = `https://${projectId}.supabase.co/functions/v1/make-server-73b64ebc`;

// Helper to get access token from localStorage
const getAccessToken = () => {
  return localStorage.getItem('accessToken');
};

// Helper to make authenticated API calls
const apiCall = async (endpoint: string, options: RequestInit = {}) => {
  const accessToken = getAccessToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers as Record<string, string>,
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  } else {
    headers['Authorization'] = `Bearer ${publicAnonKey}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'API request failed');
  }

  return data;
};

// Auth APIs
export const authApi = {
  signup: async (email: string, password: string, name: string, businessName: string) => {
    return apiCall('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name, businessName }),
    });
  },

  signin: async (email: string, password: string) => {
    const data = await apiCall('/auth/signin', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (data.accessToken) {
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('user', JSON.stringify(data.user));
    }

    return data;
  },

  signout: async () => {
    await apiCall('/auth/signout', { method: 'POST' });
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');
  },

  getSession: async () => {
    return apiCall('/auth/session');
  },
};

// Agent APIs
export const agentApi = {
  getActiveAgents: async (filters?: { city?: string; state?: string; service?: string }) => {
    const params = new URLSearchParams();
    if (filters?.city) params.append('city', filters.city);
    if (filters?.state) params.append('state', filters.state);
    if (filters?.service) params.append('service', filters.service);

    const query = params.toString();
    return apiCall(`/agents${query ? `?${query}` : ''}`);
  },

  getMyProfile: async () => {
    return apiCall('/agents/me');
  },

  saveProfile: async (profileData: any) => {
    return apiCall('/agents/profile', {
      method: 'POST',
      body: JSON.stringify(profileData),
    });
  },
};

// Payment APIs
export const paymentApi = {
  initialize: async (email: string, amount: number) => {
    return apiCall('/payments/initialize', {
      method: 'POST',
      body: JSON.stringify({ email, amount }),
    });
  },

  verify: async (reference: string) => {
    return apiCall('/payments/verify', {
      method: 'POST',
      body: JSON.stringify({ reference }),
    });
  },

  getStatus: async () => {
    return apiCall('/payments/status');
  },
};

// Admin APIs
export const adminApi = {
  getAllAgents: async () => {
    return apiCall('/admin/agents');
  },

  verifyAgent: async (agentId: string, isVerified: boolean) => {
    return apiCall(`/admin/agents/${agentId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ isVerified }),
    });
  },
};
