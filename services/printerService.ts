import { Sale } from '@/types';

export const generateReceiptContent = (sale: Sale, pharmacyName: string = 'صيدلية نكسس'): string => {
  const date = new Date(sale.timestamp).toLocaleString('ar-EG');
  
  const padArabic = (str: string, length: number, char: string = ' ', end: boolean = true) => {
    const strLen = str.length;
    if (strLen >= length) return str.substring(0, length);
    const padding = char.repeat(length - strLen);
    return end ? str + padding : padding + str;
  };

  let content = `
================================
         ${pharmacyName}         
================================
التاريخ: ${date}
رقم الفاتورة: ${sale.id.substring(0, 8)}
--------------------------------
الصنف          الكمية    السعر
--------------------------------
`;

  sale.items.forEach(item => {
    const itemName = (item as any).name || item.productId;
    const nameStr = padArabic(itemName, 15);
    const qtyStr = padArabic(item.quantity.toString(), 6);
    const priceStr = padArabic(item.price.toFixed(2), 8, ' ', false);
    content += `${nameStr} ${qtyStr} ${priceStr}\n`;
  });

  content += `--------------------------------\n`;
  content += `المجموع الفرعي: ${padArabic((sale.total - sale.tax + sale.discount).toFixed(2), 10, ' ', false)} ج.م\n`;
  content += `الضريبة (14%): ${padArabic(sale.tax.toFixed(2), 10, ' ', false)} ج.م\n`;
  if (sale.discount > 0) {
    content += `الخصم: ${padArabic(sale.discount.toFixed(2), 10, ' ', false)} ج.م\n`;
  }
  content += `--------------------------------\n`;
  content += `الإجمالي: ${padArabic(sale.total.toFixed(2), 10, ' ', false)} ج.م\n`;
  content += `================================\n`;
  content += `      شكراً لزيارتكم!      \n`;
  content += `================================\n`;

  return content;
};

export const printTestPage = async () => {
  const content = `
================================
      اختبار الطباعة نكسس      
================================
التاريخ: ${new Date().toLocaleString('ar-EG')}
الحالة: يعمل بشكل صحيح
--------------------------------
هذا نص تجريبي باللغة العربية
للتأكد من سلامة الطباعة والترميز
--------------------------------
1234567890
ABCDEFGHIJKLMNOPQRSTUVWXYZ
أ ب ت ث ج ح خ د ذ ر ز س ش ص
================================
`;
  try {
    const socket = new WebSocket('ws://localhost:8888');
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'PRINT', content }));
      socket.close();
    };
  } catch (error) {
    console.error('Failed to print test page:', error);
  }
};

export const printReceipt = async (sale: Sale, pharmacyName?: string) => {
  const receiptContent = generateReceiptContent(sale, pharmacyName);
  try {
    const socket = new WebSocket('ws://localhost:8888');
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'PRINT', content: receiptContent }));
      socket.close();
    };
    socket.onerror = (error) => {
      console.error('Printer bridge error:', error);
    };
  } catch (error) {
    console.error('Failed to connect to printer bridge:', error);
  }
};

