import type { Scout } from "../types/scout";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export async function fetchScouts(): Promise<Scout[]> {
  const response = await fetch(`${API_BASE}/api/scouts`);
  if (!response.ok) {
    throw new Error(`Failed to fetch scouts: ${response.status}`);
  }
  return response.json();
}

export async function registerScout(name: string): Promise<Scout> {
  const response = await fetch(`${API_BASE}/api/scouts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    throw new Error(`Failed to register scout: ${response.status}`);
  }
  return response.json();
}
