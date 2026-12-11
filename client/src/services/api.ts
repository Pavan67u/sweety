import axios, { type AxiosRequestConfig } from 'axios';
import type {
  DailyReport,
  Period,
  Reading,
  ReadingInput,
  Report,
  Session,
} from '../model';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
});
export const sessionKey = 'sweety.session';
export const expiredEvent = 'sweety:session-expired';

http.interceptors.request.use((request) => {
  const stored = sessionStorage.getItem(sessionKey);
  if (stored && !request.url?.startsWith('/auth/')) {
    request.headers.Authorization = 'Bearer ' + JSON.parse(stored).token;
  }
  return request;
});

http.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && error.config?.headers?.Authorization) {
    const current = sessionStorage.getItem(sessionKey);
    if (
      current &&
      error.config.headers.Authorization ===
        'Bearer ' + JSON.parse(current).token
    ) {
      window.dispatchEvent(new Event(expiredEvent));
    }
  }
  return Promise.reject(error);
});

async function data<T>(config: AxiosRequestConfig): Promise<T> {
  return (await http.request<{ data: T }>(config)).data.data;
}

export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.error?.message ??
      'Could not reach Sweety. Please try again.'
    );
  }
  return 'Something went wrong. Please try again.';
}

export const api = {
  meta: (signal?: AbortSignal) =>
    data<{ today: string; timezone: string }>({ url: '/meta', signal }),
  signup: (form: { name: string; email: string; password: string }) =>
    data({ url: '/auth/signup', method: 'POST', data: form }),
  login: (form: { email: string; password: string }) =>
    data<Session>({ url: '/auth/login', method: 'POST', data: form }),
  daily: (date: string, signal: AbortSignal) =>
    data<DailyReport>({ url: '/reports/daily', params: { date }, signal }),
  report: (period: Period, date: string, signal: AbortSignal) =>
    data<Report>({ url: '/reports/' + period, params: { date }, signal }),
  latestReadings: (signal: AbortSignal) =>
    data<Reading[]>({ url: '/readings', params: { limit: 1 }, signal }),
  save: (reading: ReadingInput, id?: string) =>
    data<Reading>({
      url: id ? '/readings/' + id : '/readings',
      method: id ? 'PUT' : 'POST',
      data: reading,
    }),
  delete: (id: string) => http.delete('/readings/' + id),
};
