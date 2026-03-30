import { create } from 'zustand';

interface UserState {
  user: {
    uid: string;
    email: string | null;
    role: 'admin' | 'pharmacist' | null;
    tenantId: string | null;
  } | null;
  language: 'ar' | 'en';
  setUser: (user: UserState['user']) => void;
  setLanguage: (lang: 'ar' | 'en') => void;
  clearUser: () => void;
}

export const useUserStore = create<UserState>((set) => ({
  user: null,
  language: typeof window !== 'undefined' ? (localStorage.getItem('nexus_lang') as 'ar' | 'en') || 'ar' : 'ar',
  setUser: (user) => set({ user }),
  setLanguage: (lang) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('nexus_lang', lang);
    }
    set({ language: lang });
  },
  clearUser: () => set({ user: null }),
}));
