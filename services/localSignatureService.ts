export const signInvoice = async (invoiceData: any) => {
  try {
    const response = await fetch('http://localhost:8888/sign', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invoiceData),
    });
    
    if (!response.ok) {
      throw new Error('Failed to sign invoice');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error signing invoice:', error);
    throw new Error('برجاء تشغيل برنامج التوقيع الرقمي على جهاز الكمبيوتر');
  }
};
