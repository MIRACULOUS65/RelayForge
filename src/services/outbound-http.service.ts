
import { lookup as dnsLookup } from "node:dns";
import type { LookupFunction } from "node:net";

import ipaddr from "ipaddr.js";

import { Agent, fetch } from "undici";


// Hostnames that should never be accepted as public destinations.
const blockedHostnameSuffixes = [
  ".localhost",
  ".local",
  ".internal",
  ".home.arpa",
];

const isBlockedHostname = (hostname: string): boolean => {
  const normalized = hostname
    .toLowerCase()
    .replace(/\.$/, "");

  return (
    normalized === "localhost" ||
    blockedHostnameSuffixes.some((suffix) =>
      normalized.endsWith(suffix)
    )
  );
};


// Allow globally routable unicast addresses only.
const isPublicAddress = (address: string): boolean => {
  try {
    if (!ipaddr.isValid(address)) {
      return false;
    }

    const parsed = ipaddr.process(address);

    return parsed.range() === "unicast";

  } catch {
    return false;
  }
};


// Construct a DNS lookup error.
const createLookupError = (
  message: string,
  code = "EACCES"
): NodeJS.ErrnoException => {

  const error = new Error(message) as NodeJS.ErrnoException;

  error.code = code;

  return error;
};


// This lookup is executed by Undici when it establishes
// a network connection.
//
// We validate the actual addresses returned at connection
// time and return only validated addresses to the socket.
const safeLookup: LookupFunction = (
  hostname,
  options,
  callback
) => {

  if (isBlockedHostname(hostname)) {
    callback(
      createLookupError("Internal destinations are blocked"),
      "",
      4
    );

    return;
  }

  dnsLookup(
    hostname,
    {
      all: true,
      order: "verbatim",
    },
    (error, addresses) => {

      if (error) {
        callback(error, "", 4);

        return;
      }

      // Do not accept a hostname if ANY resolved address
      // is non-public.
      if (
        addresses.length === 0 ||
        addresses.some(
          (item) => !isPublicAddress(item.address)
        )
      ) {
        callback(
          createLookupError(
            "Destination resolves to a non-public IP address"
          ),
          "",
          4
        );

        return;
      }

      // Respect the requested address family.
      const matchingAddresses = options.family
        ? addresses.filter(
            (item) => item.family === options.family
          )
        : addresses;

      if (matchingAddresses.length === 0) {
        callback(
          createLookupError(
            "No matching public IP address found",
            "EAI_ADDRFAMILY"
          ),
          "",
          4
        );

        return;
      }

      if (options.all) {
        callback(null, matchingAddresses);

        return;
      }

      const selectedAddress = matchingAddresses[0];

      callback(
        null,
        selectedAddress.address,
        selectedAddress.family
      );
    }
  );
};


// Shared HTTP connection pool for this worker process.
const outboundAgent = new Agent({
  connect: {
    lookup: safeLookup,
    timeout: 5000,
  },
});


// Validate a webhook destination before sending.
export const validateDestinationUrl = (
  rawUrl: string
): URL => {

  const url = new URL(rawUrl);

  if (
    url.protocol !== "http:" &&
    url.protocol !== "https:"
  ) {
    throw new Error(
      "Only HTTP and HTTPS destinations are supported"
    );
  }

  if (url.username || url.password) {
    throw new Error(
      "Webhook URLs must not contain credentials"
    );
  }

  if (url.hash) {
    throw new Error(
      "Webhook URLs must not contain URL fragments"
    );
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "");

  if (isBlockedHostname(hostname)) {
    throw new Error(
      "Internal destinations are blocked"
    );
  }

  // Validate IP literals immediately.
  // Domain names are validated by safeLookup at connection time.
  if (
    ipaddr.isValid(hostname) &&
    !isPublicAddress(hostname)
  ) {
    throw new Error(
      "Private and reserved IP addresses are blocked"
    );
  }

  return url;
};


// Export the outbound HTTP client.
export const sendWebhookRequest = async (
  rawUrl: string,
  payload: Record<string, unknown>,
  headers: Record<string, string>,
  timeoutMs: number
) => {

  const url = validateDestinationUrl(rawUrl);

  return fetch(url, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "User-Agent": "RelayForge/0.1",
      ...headers,
    },

    body: JSON.stringify(payload),

    // Do not follow redirects automatically.
    redirect: "manual",

    // Stop the request if the timeout is reached.
    signal: AbortSignal.timeout(timeoutMs),

    // Use our validated DNS lookup implementation.
    dispatcher: outboundAgent,
  });
};


// Close the HTTP connection pool during worker shutdown.
export const closeOutboundHttpClient = async (): Promise<void> => {
  await outboundAgent.close();
};
