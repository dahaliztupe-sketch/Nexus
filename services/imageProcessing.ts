/**
 * Image preprocessing utilities for OCR enhancement.
 * These functions typically run in the browser context using Canvas API.
 */

export const convertToGrayscale = (canvas: HTMLCanvasElement) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  for (let i = 0; i < data.length; i += 4) {
    const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
    data[i] = avg;     // R
    data[i + 1] = avg; // G
    data[i + 2] = avg; // B
  }
  
  ctx.putImageData(imageData, 0, 0);
};

export const enhanceContrast = (canvas: HTMLCanvasElement, contrast: number = 1.2) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  
  for (let i = 0; i < data.length; i += 4) {
    data[i] = factor * (data[i] - 128) + 128;
    data[i + 1] = factor * (data[i + 1] - 128) + 128;
    data[i + 2] = factor * (data[i + 2] - 128) + 128;
  }
  
  ctx.putImageData(imageData, 0, 0);
};

/**
 * Simplified deskewing logic. 
 * Real deskewing usually requires edge detection or Hough transform.
 */
export const deskew = (canvas: HTMLCanvasElement) => {
  // Placeholder for complex deskewing logic
  // In a real app, you might use a library or a more advanced algorithm
  console.log('Deskewing logic would go here');
};

export const preprocessImage = async (imageSrc: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(imageSrc);
        return;
      }
      
      ctx.drawImage(img, 0, 0);
      
      // Apply filters
      convertToGrayscale(canvas);
      enhanceContrast(canvas, 30);
      deskew(canvas);
      
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => resolve(imageSrc);
    img.src = imageSrc;
  });
};
