/**
 * Utility for retrying asynchronous operations with exponential backoff.
 */

export interface RetryOptions {
  maxAttempts?: number;
  initialDelay?: number;
  maxDelay?: number;
  factor?: number;
  retryCondition?: (error: any) => boolean;
}

export const retry = async <T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> => {
  const {
    maxAttempts = 3,
    initialDelay = 1000,
    maxDelay = 10000,
    factor = 2,
    retryCondition = () => true,
  } = options;

  let lastError: any;
  let delay = initialDelay;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxAttempts || !retryCondition(error)) {
        throw error;
      }

      console.warn(`Attempt ${attempt} failed. Retrying in ${delay}ms...`, error);
      
      await new Promise((resolve) => setTimeout(resolve, delay));
      
      delay = Math.min(delay * factor, maxDelay);
    }
  }

  throw lastError;
};
