import { GoogleGenAI, Type, GenerateContentParameters } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY! });

export interface InventoryPrediction {
  productId: string;
  productName: string;
  currentStock: number;
  predictedDemandNext30Days: number;
  suggestedOrderQuantity: number;
  confidence: number;
  reasoning: string;
}

export const callGeminiWithRetry = async (params: GenerateContentParameters, retries: number = 3, delay: number = 1000): Promise<any> => {
  try {
    const response = await ai.models.generateContent(params);
    return response;
  } catch (error: any) {
    if (retries > 0 && (error.status === 429 || error.status >= 500)) {
      console.warn(`Gemini API error ${error.status}, retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return callGeminiWithRetry(params, retries - 1, delay * 2);
    }
    throw error;
  }
};

/**
 * Generates inventory predictions based on historical sales data.
 */
export const predictInventoryNeeds = async (
  salesData: any[],
  currentInventory: any[]
): Promise<InventoryPrediction[]> => {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    As an AI inventory analyst for a pharmacy, analyze the following sales data and current inventory levels.
    Provide predictions for demand over the next 30 days and suggest purchase order quantities.
    
    Sales Data (last 90 days):
    ${JSON.stringify(salesData)}
    
    Current Inventory:
    ${JSON.stringify(currentInventory)}
    
    Return a JSON array of predictions for each product.
  `;

  try {
    const response = await callGeminiWithRetry({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.3,
        maxOutputTokens: 1000,
        seed: 12345,
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              productId: { type: Type.STRING },
              productName: { type: Type.STRING },
              currentStock: { type: Type.NUMBER },
              predictedDemandNext30Days: { type: Type.NUMBER },
              suggestedOrderQuantity: { type: Type.NUMBER },
              confidence: { type: Type.NUMBER },
              reasoning: { type: Type.STRING },
            },
            required: ["productId", "productName", "currentStock", "predictedDemandNext30Days", "suggestedOrderQuantity", "confidence", "reasoning"],
          },
        },
      },
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error predicting inventory needs:", error);
    throw error;
  }
};

export const extractPrescriptionData = async (imageBase64: string) => {
  const model = "gemini-3-flash-preview";
  const prompt = "Extract prescription details: patient name, doctor name, date, and list of drugs (name, dosage, frequency). Return as JSON.";
  
  const response = await callGeminiWithRetry({
    model,
    contents: [
      { text: prompt },
      { inlineData: { data: imageBase64, mimeType: "image/jpeg" } }
    ],
    config: {
      responseMimeType: "application/json",
      temperature: 0.1,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          patientName: { type: Type.STRING },
          doctorName: { type: Type.STRING },
          date: { type: Type.STRING },
          drugs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                dosage: { type: Type.STRING },
                frequency: { type: Type.STRING }
              }
            }
          },
          confidence: { type: Type.NUMBER }
        }
      }
    }
  });
  
  return JSON.parse(response.text);
};

export const extractInvoiceData = async (imageBase64: string) => {
  const model = "gemini-3-flash-preview";
  const prompt = "Extract invoice details: supplier name, invoice number, date, and list of items (name, quantity, unit price, expiry date). Return as JSON.";
  
  const response = await callGeminiWithRetry({
    model,
    contents: [
      { text: prompt },
      { inlineData: { data: imageBase64, mimeType: "image/jpeg" } }
    ],
    config: {
      responseMimeType: "application/json",
      temperature: 0.1,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          supplierName: { type: Type.STRING },
          invoiceNumber: { type: Type.STRING },
          date: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                unitPrice: { type: Type.NUMBER },
                expiryDate: { type: Type.STRING }
              }
            }
          }
        }
      }
    }
  });
  
  return JSON.parse(response.text);
};
