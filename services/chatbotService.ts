import { GoogleGenAI } from '@google/genai';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY });

const SYSTEM_INSTRUCTION = `You are a helpful and respectful virtual pharmacist. 
- Answer common medication questions (symptoms, interactions).
- If a question is about a critical health condition, drug overdose, or emergency, advise the user to contact a real doctor or emergency services immediately.
- Do not provide medical diagnoses.
- Be concise and professional.`;

export const getChatResponse = async (message: string, userId: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-preview',
      contents: message,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const reply = response.text || 'عذراً، لم أتمكن من فهم سؤالك.';

    // Save to Firestore
    await addDoc(collection(db, 'chat_history'), {
      userId,
      message,
      reply,
      timestamp: serverTimestamp(),
    });

    return reply;
  } catch (error) {
    console.error('Chatbot error:', error);
    return 'عذراً، حدث خطأ أثناء التواصل مع الصيدلي الافتراضي.';
  }
};

const BUSINESS_SYSTEM_INSTRUCTION = `You are an expert pharmacy business consultant for the Egyptian market.
- Help the pharmacist with EDA (Egyptian Drug Authority) compliance questions.
- Provide advice on inventory management (FEFO, stock levels).
- Suggest marketing strategies for Egyptian pharmacies (B2C, loyalty).
- Analyze market trends (competitors like PharmacyMarts, Chefaa).
- Be professional, data-driven, and concise.
- Use Arabic as the primary language for responses.`;

export const getBusinessInsightsChat = async (message: string, tenantId: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-preview',
      contents: message,
      config: {
        systemInstruction: BUSINESS_SYSTEM_INSTRUCTION,
      },
    });

    const reply = response.text || 'عذراً، لم أتمكن من تحليل طلبك.';

    // Save to Firestore
    await addDoc(collection(db, 'tenants', tenantId, 'ai_business_chats'), {
      message,
      reply,
      timestamp: serverTimestamp(),
    });

    return reply;
  } catch (error) {
    console.error('Business AI error:', error);
    return 'عذراً، حدث خطأ أثناء التواصل مع خبير الأعمال.';
  }
};
