export const withTimeout = <T>(
  promise: Promise<T>,
  ms: number = 15000,
  errorMessage: string = 'Operation timed out'
): Promise<T> => {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(errorMessage)), ms)
  );
  return Promise.race([promise, timeout]);
};

export const withTimeoutFallback = async <T>(
  promise: Promise<T>,
  fallback: () => Promise<T>,
  ms: number = 3000
): Promise<T> => {
  try {
    return await withTimeout(promise, ms);
  } catch (error) {
    console.warn('Timeout or error, using fallback:', error);
    return await fallback();
  }
};
