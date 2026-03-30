'use client';

import { useState, useRef, useEffect } from 'react';
import { useUiStore } from '@/store/uiStore';
import { chatbotService } from '@/services/aiService';
import { Send, Bot, User, Loader2, MessageSquare, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUserStore } from '@/store/userStore';

export default function ChatPage() {
  const { user } = useUserStore();
  const [messages, setMessages] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { showError } = useUiStore();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading || !user?.tenantId) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setLoading(true);

    try {
      const response = await chatbotService(userMessage, messages);
      setMessages(prev => [...prev, { role: 'model', text: response }]);
    } catch (e) {
      showError('فشل التواصل مع الصيدلي الافتراضي');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] max-w-4xl mx-auto p-4">
      <header className="flex items-center justify-between mb-6 p-4 bg-card rounded-2xl border border-border">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 p-2 rounded-full">
            <Bot className="text-primary" size={24} />
          </div>
          <div>
            <h1 className="font-bold text-lg">الصيدلي الافتراضي (Nexus AI)</h1>
            <p className="text-xs text-muted-foreground">مساعدك الذكي للاستشارات الدوائية</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 bg-success rounded-full animate-pulse"></span>
          <span className="text-xs text-muted-foreground">متصل الآن</span>
        </div>
      </header>

      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-4 p-4 mb-4 bg-card/50 rounded-2xl border border-border/50 scroll-smooth"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center p-8 opacity-50">
            <MessageSquare size={48} className="mb-4" />
            <p className="text-lg font-medium">أهلاً بك! كيف يمكنني مساعدتك اليوم؟</p>
            <p className="text-sm">يمكنك سؤالي عن الأدوية، التفاعلات الدوائية، أو الأعراض الجانبية.</p>
          </div>
        )}

        {messages.map((msg, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
            animate={{ opacity: 1, x: 0 }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`flex gap-3 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`p-2 rounded-full h-fit mt-1 ${msg.role === 'user' ? 'bg-primary text-white' : 'bg-card border border-border'}`}>
                {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
              </div>
              <div className={`p-4 rounded-2xl shadow-sm ${msg.role === 'user' ? 'bg-primary text-white rounded-tr-none' : 'bg-card border border-border rounded-tl-none'}`}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
              </div>
            </div>
          </motion.div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="flex gap-3 max-w-[80%]">
              <div className="p-2 rounded-full h-fit mt-1 bg-card border border-border">
                <Bot size={16} />
              </div>
              <div className="p-4 rounded-2xl bg-card border border-border rounded-tl-none flex items-center gap-2">
                <Loader2 className="animate-spin text-primary" size={16} />
                <span className="text-xs italic text-muted-foreground">جاري التفكير...</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="relative">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
          placeholder="اكتب سؤالك هنا..."
          className="w-full p-4 pr-16 bg-card border border-border rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all shadow-lg"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || loading}
          className="absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Send size={20} />
        </button>
      </div>
      
      <p className="text-[10px] text-center mt-4 text-muted-foreground">
        تنبيه: هذا المساعد الذكي يقدم معلومات استرشادية فقط. لا تغني هذه المعلومات عن استشارة الطبيب المختص في الحالات الحرجة.
      </p>
    </div>
  );
}
