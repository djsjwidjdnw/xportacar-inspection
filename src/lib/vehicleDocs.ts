// Seller document photos — registration / Mulkiya, insurance, service book and
// the door-jamb VIN plate (every photo in category "documents") — live in the
// PRIVATE vehicle-documents bucket (web migration 042). The vehicle_photos row
// stores the authenticated URL (…/object/authenticated/vehicle-documents/<path>),
// which opens nothing without a token; to show a thumbnail the app asks for a
// short-lived signed URL (admins and the car's own inspector only, by policy).

import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export const DOCS_BUCKET = "vehicle-documents";
const AUTH_MARK = `/object/authenticated/${DOCS_BUCKET}/`;
const SIGN_SECONDS = 60 * 60;

/** The URL stored on a vehicle_photos row for a document at `key`. */
export function docUrlFor(key: string): string {
  const { data } = supabase.storage.from(DOCS_BUCKET).getPublicUrl(key);
  return data.publicUrl.replace(`/object/public/${DOCS_BUCKET}/`, AUTH_MARK);
}

/** The object path inside vehicle-documents, or null for any other URI. */
export function docPathFromUrl(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const i = uri.indexOf(AUTH_MARK);
  return i < 0 ? null : decodeURIComponent(uri.slice(i + AUTH_MARK.length).split("?")[0]);
}

// Signed URLs are reused until shortly before they expire, so re-renders and
// revisits of a step don't re-sign.
const cache = new Map<string, { url: string; until: number }>();

export async function signedDocUrl(uri: string): Promise<string | null> {
  const path = docPathFromUrl(uri);
  if (!path) return uri;
  const hit = cache.get(path);
  if (hit && hit.until > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(path, SIGN_SECONDS);
  if (error || !data?.signedUrl) return null;
  cache.set(path, { url: data.signedUrl, until: Date.now() + (SIGN_SECONDS - 120) * 1000 });
  return data.signedUrl;
}

/**
 * What an <Image> can load for `uri`: local files and public photo URLs pass
 * straight through; a private document URL resolves to a signed URL.
 * `null` while signing (or when signing failed).
 */
export function useDisplayUri(uri: string | null | undefined): string | null {
  const isDoc = !!docPathFromUrl(uri);
  const [signed, setSigned] = useState<string | null>(null);
  useEffect(() => {
    if (!uri || !isDoc) { setSigned(null); return; }
    let on = true;
    setSigned(null);
    void signedDocUrl(uri).then((u) => { if (on) setSigned(u); });
    return () => { on = false; };
  }, [uri, isDoc]);
  if (!uri) return null;
  return isDoc ? signed : uri;
}
