export type ToastVariant = "success" | "error" | "info";

export interface ToastPayload {
  id: number;
  message: string;
  variant: ToastVariant;
}

export const TOAST_EVENT = "swifitnest-toast";
let nextToastId = 1;

export function showToast(message: string, variant: ToastVariant = "info") {
  if (typeof window === "undefined") return;
  const detail: ToastPayload = {
    id: nextToastId++,
    message,
    variant,
  };
  window.dispatchEvent(new CustomEvent<ToastPayload>(TOAST_EVENT, { detail }));
}
