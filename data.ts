/// <reference types="vite/client" />
import { createClient } from "@supabase/supabase-js";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
export const db = url && key ? createClient(url, key) : null;
export type Profile = {
  id: string;
  name: string;
  dob: string;
  gender: string;
  preference: string;
  city: string;
  lat: number | null;
  lon: number | null;
  photos: string[];
  bio: string;
  interests: string[];
  radius: number;
  video: string;
};
export type Person = Pick<
  Profile,
  "id" | "name" | "city" | "photos" | "bio" | "interests" | "video"
> & { age: number; km: number | null; room: string | null };
export const empty: Profile = {
  id: "local",
  name: "",
  dob: "",
  gender: "",
  preference: "Everyone",
  city: "",
  lat: null,
  lon: null,
  photos: [],
  bio: "",
  interests: [],
  radius: 30,
  video: "",
};
export function age(date: string) {
  const now = new Date(),
    dob = new Date(date + "T00:00:00");
  let years = now.getFullYear() - dob.getFullYear();
  dob.setFullYear(now.getFullYear());
  if (now < dob) years--;
  return years;
}
