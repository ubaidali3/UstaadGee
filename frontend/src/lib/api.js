import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api',
  withCredentials: true,
  timeout: 20000,
});

export const errorText = (e) => {
  const d = e?.response?.data?.error;
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map((x) => x.message).join('. ');
  if (e?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  if (!e?.response)
    return 'Cannot reach the server. Check your internet connection and that the backend is running.';
  return 'Something went wrong. Please try again.';
};
