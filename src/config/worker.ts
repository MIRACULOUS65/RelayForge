
const readPositiveInteger = (
  name: string,
  defaultValue: number
): number => {

  const rawValue = process.env[name];

  if (rawValue === undefined || rawValue.trim() === "") {
    return defaultValue;
  }

  const value = Number(rawValue);

  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(
      `${name} must be a positive integer`
    );
  }

  return value;
};


export const workerConfig = {

  // Maximum deliveries claimed and processed concurrently.
  batchSize: readPositiveInteger(
    "WORKER_BATCH_SIZE",
    5
  ),

  // Time between queue polling operations.
  pollIntervalMs: readPositiveInteger(
    "WORKER_POLL_INTERVAL_MS",
    1000
  ),

  // Maximum time for an outbound webhook request.
  requestTimeoutMs: readPositiveInteger(
    "WEBHOOK_TIMEOUT_MS",
    10000
  ),

  // Worker ownership lease.
  leaseSeconds: readPositiveInteger(
    "WORKER_LEASE_SECONDS",
    60
  ),
};


if (workerConfig.batchSize > 100) {
  throw new Error(
    "WORKER_BATCH_SIZE cannot exceed 100"
  );
}


// The lease must remain longer than the HTTP timeout
// with some room for database finalization.
if (
  workerConfig.leaseSeconds * 1000 <=
  workerConfig.requestTimeoutMs + 5000
) {
  throw new Error(
    "WORKER_LEASE_SECONDS must exceed the HTTP timeout by at least 5 seconds"
  );
}
