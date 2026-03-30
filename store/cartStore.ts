import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SaleItem } from '../types';

interface CartState {
  items: SaleItem[];
  addItem: (item: SaleItem) => void;
  removeItem: (productId: string, batchId: string) => void;
  updateQuantity: (productId: string, batchId: string, quantity: number) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (item) =>
        set((state) => {
          const existingItemIndex = state.items.findIndex(
            (i) => i.productId === item.productId && i.batchId === item.batchId
          );
          if (existingItemIndex >= 0) {
            const newItems = [...state.items];
            newItems[existingItemIndex].quantity += item.quantity;
            return { items: newItems };
          }
          return { items: [...state.items, item] };
        }),
      removeItem: (productId, batchId) =>
        set((state) => ({
          items: state.items.filter(
            (i) => !(i.productId === productId && i.batchId === batchId)
          ),
        })),
      updateQuantity: (productId, batchId, quantity) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.productId === productId && i.batchId === batchId
              ? { ...i, quantity }
              : i
          ),
        })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: 'pos-cart-storage',
    }
  )
);
