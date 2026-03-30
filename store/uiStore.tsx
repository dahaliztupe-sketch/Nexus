import { create } from 'zustand';
import toast from 'react-hot-toast';

interface Alert {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

interface UIState {
  isLoading: boolean;
  loadingProgress: number | null;
  isSlowConnection: boolean;
  offlineMode: boolean;
  setLoading: (loading: boolean) => void;
  setLoadingProgress: (progress: number | null) => void;
  setIsSlowConnection: (isSlow: boolean) => void;
  setOfflineMode: (isOffline: boolean) => void;
  alerts: Alert[];
  addAlert: (alert: Omit<Alert, 'id'>) => void;
  removeAlert: (id: string) => void;
  addToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  showError: (message: string, details?: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  isLoading: false,
  loadingProgress: null,
  isSlowConnection: false,
  offlineMode: false,
  setLoading: (isLoading) => set({ isLoading }),
  setLoadingProgress: (loadingProgress) => set({ loadingProgress }),
  setIsSlowConnection: (isSlowConnection) => set({ isSlowConnection }),
  setOfflineMode: (offlineMode) => set({ offlineMode }),
  alerts: [],
  addAlert: (alert) =>
    set((state) => {
      const id = Math.random().toString(36).substring(2, 9);
      return { alerts: [...state.alerts, { ...alert, id }] };
    }),
  removeAlert: (id) =>
    set((state) => ({
      alerts: state.alerts.filter((a) => a.id !== id),
    })),
  addToast: (message, type = 'info') => {
    if (type === 'success') toast.success(message);
    else if (type === 'error') toast.error(message);
    else if (type === 'warning') toast(message, { icon: '⚠️' });
    else toast(message);
  },
  showError: (message, details) => {
    toast.error(
      (t) => (
        <div className="flex flex-col gap-1 cursor-pointer" onClick={() => toast.dismiss(t.id)}>
          <span className="font-bold">{message}</span>
          {details && <span className="text-xs opacity-80 mt-1">{details}</span>}
        </div>
      ),
      { duration: 6000 }
    );
  }
}));

export const useUiStore = useUIStore;
