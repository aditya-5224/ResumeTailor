async function retryWithBackoff(fn, options = {}) {
  const maxRetries = options.maxRetries ?? 3;
  const initialDelayMs = options.initialDelayMs ?? 1000;
  const maxDelayMs = options.maxDelayMs ?? 30000;
  const isRetryable = options.isRetryable || (() => false);

  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries || !isRetryable(error)) {
        throw error;
      }

      const exponentialDelay = Math.min(initialDelayMs * (2 ** attempt), maxDelayMs);
      const jitter = Math.random() * 0.1 * exponentialDelay;
      const delayMs = Math.round(exponentialDelay + jitter);

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

module.exports = retryWithBackoff;
