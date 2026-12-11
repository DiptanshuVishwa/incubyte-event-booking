export function extractErrorDetails(error) {
  const details = error?.response?.data?.error?.details;
  if (!Array.isArray(details)) return [];
  return details
    .filter((d) => d && typeof d.message === "string")
    .map((d) => ({
      path: d.path || "",
      message: d.message,
    }));
}

export function extractErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (!error?.response) {
    return "Cannot reach the server. Check your connection and try again.";
  }
  const data = error.response.data;
  if (data?.error?.details && Array.isArray(data.error.details) && data.error.details.length > 0) {
    return data.error.details.map((d) => d?.message).filter(Boolean).join(". ");
  }
  return data?.error?.message || fallback;
}
