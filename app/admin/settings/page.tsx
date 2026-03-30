'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Save, Loader2 } from 'lucide-react';
import { useUserStore } from '@/store/userStore';
import { saveETACredentials, getETACredentials } from '@/services/settingsService';

export default function SettingsPage() {
  const { user } = useUserStore();
  const [etaClientId, setEtaClientId] = useState('');
  const [etaClientSecret, setEtaClientSecret] = useState('');
  const [etaApiUrl, setEtaApiUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user?.tenantId) return;
    const loadSettings = async () => {
      try {
        const credentials = await getETACredentials(user.tenantId!);
        if (credentials) {
          setEtaClientId(credentials.clientId || '');
          setEtaClientSecret(credentials.clientSecret || '');
          setEtaApiUrl(credentials.apiUrl || '');
        }
      } catch (error) {
        console.error('Error loading settings:', error);
        toast.error('فشل في تحميل الإعدادات');
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, [user?.tenantId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.tenantId) return;
    setIsSaving(true);
    
    try {
      await saveETACredentials(user.tenantId, {
        clientId: etaClientId,
        clientSecret: etaClientSecret,
        apiUrl: etaApiUrl,
      });
      toast.success('تم حفظ الإعدادات بنجاح');
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('فشل في حفظ الإعدادات');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-headline font-bold text-primary mb-6">إعدادات النظام</h1>
      
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">إعدادات منظومة الإيصال الإلكتروني (ETA)</h2>
        
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              رابط الـ API (API URL)
            </label>
            <input
              type="url"
              value={etaApiUrl}
              onChange={(e) => setEtaApiUrl(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-left"
              dir="ltr"
              placeholder="https://api.invoicing.eta.gov.eg"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              معرف العميل (Client ID)
            </label>
            <input
              type="text"
              value={etaClientId}
              onChange={(e) => setEtaClientId(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-left"
              dir="ltr"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              الرقم السري للعميل (Client Secret)
            </label>
            <input
              type="password"
              value={etaClientSecret}
              onChange={(e) => setEtaClientSecret(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-left"
              dir="ltr"
            />
          </div>
          
          <div className="pt-4">
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center justify-center gap-2 w-full bg-primary text-white py-2 px-4 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Save className="w-5 h-5" />
              )}
              حفظ الإعدادات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
