import { getSalesByRange } from './saleService';
import { callGeminiWithRetry } from './aiService';
import { Type } from '@google/genai';

/**
 * Predicts demand for a specific product based on historical sales.
 */
export const predictDemand = async (tenantId: string, productId: string, days: number = 7) => {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - 90); // Look at last 90 days
  
  const sales = await getSalesByRange(tenantId, startDate, endDate);
  const productSales = sales.filter(s => s.items.some(i => i.productId === productId));
  
  const model = "gemini-3-flash-preview";
  const prompt = `
    Analyze the following sales history for product ${productId} over the last 90 days.
    Predict the demand for the next ${days} days.
    
    Sales History:
    ${JSON.stringify(productSales)}
    
    Return a JSON object with:
    - predictedQuantity: number
    - confidence: number (0-1)
    - reasoning: string
  `;

  try {
    const response = await callGeminiWithRetry({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            predictedQuantity: { type: Type.NUMBER },
            confidence: { type: Type.NUMBER },
            reasoning: { type: Type.STRING }
          },
          required: ["predictedQuantity", "confidence", "reasoning"]
        }
      }
    });
    
    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error predicting demand:", error);
    return { predictedQuantity: 0, confidence: 0, reasoning: "Prediction failed" };
  }
};

/**
 * Checks for potential drug interactions between a list of drugs.
 */
export const checkDrugInteractions = async (drugsList: string[]) => {
  if (drugsList.length < 2) return { interactions: [], safe: true };
  
  const model = "gemini-3-flash-preview";
  const prompt = `
    Check for potential drug-drug interactions between the following medications:
    ${drugsList.join(', ')}
    
    Return a JSON object with:
    - interactions: array of { drug1, drug2, severity (low, moderate, high), description }
    - safe: boolean (true if no high severity interactions)
  `;

  try {
    const response = await callGeminiWithRetry({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            interactions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  drug1: { type: Type.STRING },
                  drug2: { type: Type.STRING },
                  severity: { type: Type.STRING, enum: ["low", "moderate", "high"] },
                  description: { type: Type.STRING }
                }
              }
            },
            safe: { type: Type.BOOLEAN }
          },
          required: ["interactions", "safe"]
        }
      }
    });
    
    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error checking drug interactions:", error);
    return { interactions: [], safe: true };
  }
};
