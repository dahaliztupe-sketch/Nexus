'use client';

import { useState, useEffect } from 'react';
import { AlertTriangle, X, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getPendingInvoicesCount, syncOfflineSales } from '@/services/syncService';
import { useUiStore } from '@/store/uiStore';

export default function EmergencyBanner() {
  const { offlineMode } = useUiStore();
  const [isVisible, setIsVisible] = useState(offlineMode);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    setIsVisible(offlineMode);
  }, [offlineMode]);

  useEffect(() => {
    const checkPending = async () => {
      try {
        const count = await getPendingInvoicesCount();
        setPendingCount(count);
      } catch (e) {
        console.error(e);
      }
    };

    if (offlineMode) {
      checkPending();
      const interval = setInterval(checkPending, 5000);
      return () => clearInterval(interval);
    }
  }, [offlineMode]);

  const handleRetry = async () => {
    setIsSyncing(true);
    await syncOfflineSales();
    setIsSyncing(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -50 }}
          className="bg-error text-white px-4 py-3 shadow-lg z-50 relative"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-2 rounded-full animate-pulse">
                <AlertTriangle size={20} className="text-white" />
              </div>
              <div>
                <p className="font-bold text-sm md:text-base">⚠️ {offlineMode ? 'وضع الطوارئ: العمل بدون إنترنت.' : 'اتصال ضعيف أو خطأ في الشبكة.'}</p>
                <p className="text-xs md:text-sm text-white/80">
                  {offlineMode ? `سيتم مزامنة البيانات تلقائياً عند عودة الشبكة. الفواتير المعلقة: ${pendingCount}` : 'يرجى التحقق من اتصالك بالإنترنت.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {offlineMode && (
                <button
                  onClick={handleRetry}
                  disabled={isSyncing}
                  className="flex items-center gap-2 bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={16} className={isSyncing ? 'animate-spin' : ''} />
                  إعادة المحاولة
                </button>
              )}
              <button
                onClick={() => setIsVisible(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
