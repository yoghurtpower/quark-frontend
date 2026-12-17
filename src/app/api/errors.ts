import { HttpErrorResponse } from "@angular/common/http";

export function describeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const body = typeof error.error === "string" ? error.error.trim() : "";
    switch (error.status) {
      case 0:
        return "Cannot reach the backend. Check that quark-core is running.";
      case 400:
        return body || "The request was not valid.";
      case 401:
        return "Your session has expired. Signing you in again.";
      case 403:
        return `You do not have permission to do this${body ? ` (${body})` : ""}.`;
      case 404:
        return body || "Not found.";
      case 409:
        return body || "The request conflicts with the current state.";
      default:
        return error.status >= 500
          ? "The backend could not process the request. Try again."
          : body || `Request failed (${error.status}).`;
    }
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}
