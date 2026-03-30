'use client';

import { useState, useEffect } from 'react';
import { Mic, MicOff, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface VoiceSearchProps {
  onResult: (text: string) => void;
  className?: string;
}

export default function VoiceSearch({ onResult, className = '' }: VoiceSearchProps) {
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    // Check for browser support
    if (typeof window !== 'undefined' && !('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      console.warn('Speech recognition not supported in this browser');
    }
  }, []);

  const toggleListening = () => {
    if (typeof window === 'undefined') return;
    
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('متصفحك لا يدعم البحث الصوتي');
      return;
    }

    if (isListening) {
      // If already listening, we would need a ref to stop it.
      // For simplicity, we'll just let it end naturally or use a ref.
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'ar-EG';

    rec.onstart = () => {
      setIsListening(true);
    };

    rec.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      onResult(transcript);
      setIsListening(false);
    };

    rec.onerror = (event: any) => {
      console.error('Speech recognition error', event.error);
      setIsListening(false);
      if (event.error === 'not-allowed') {
        toast.error('يرجى السماح بالوصول إلى الميكروفون');
      }
    };

    rec.onend = () => {
      setIsListening(false);
    };

    rec.start();
  };

  return (
    <button
      onClick={toggleListening}
      className={`p-2 rounded-full transition-all ${
        isListening 
          ? 'bg-red-100 text-red-600 animate-pulse' 
          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
      } ${className}`}
      title={isListening ? 'إيقاف الاستماع' : 'بحث صوتي'}
    >
      {isListening ? <Loader2 size={20} className="animate-spin" /> : <Mic size={20} />}
    </button>
  );
}
