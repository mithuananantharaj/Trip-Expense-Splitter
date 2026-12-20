"use client";

export type TripAccessMap = Record<string, string>;

const STORAGE_KEY = "tripsplit-access-keys";
const DEMO_TRIP_ID = "demo-arunachal";
const DEMO_ACCESS_TOKEN = "public-arunachal-demo";

export function readTripAccessMap(): TripAccessMap {
  const value = window.localStorage.getItem(STORAGE_KEY);
  if (!value) return {};
  const parsed: unknown = JSON.parse(value);
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed) ||
    Object.values(parsed).some((token) => typeof token !== "string")
  ) {
    throw new Error("Stored trip access keys are invalid. Clear browser storage and try again.");
  }
  return parsed as TripAccessMap;
}

export function saveTripAccess(tripId: string, token: string): void {
  const keys = readTripAccessMap();
  keys[tripId] = token;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

export function removeTripAccess(tripId: string): void {
  const keys = readTripAccessMap();
  delete keys[tripId];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

export async function tripFetch(
  input: string,
  init: RequestInit = {},
  tripId?: string,
): Promise<Response> {
  const keys = readTripAccessMap();
  const headers = new Headers(init.headers);
  headers.set("x-trip-access-list", JSON.stringify(keys));
  if (tripId && keys[tripId]) headers.set("x-trip-access", keys[tripId]);
  else if (tripId === DEMO_TRIP_ID) headers.set("x-trip-access", DEMO_ACCESS_TOKEN);
  return fetch(input, { ...init, headers });
}

export async function readApiResponse<T>(response: Response): Promise<T> {
  const body: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "object" &&
      body.error !== null &&
      "message" in body.error &&
      typeof body.error.message === "string"
        ? body.error.message
        : "The request could not be completed.";
    throw new Error(message);
  }
  return body as T;
}
