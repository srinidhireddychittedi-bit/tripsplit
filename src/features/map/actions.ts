"use server";

import { requireUser } from "@/server/auth";
import { z } from "zod";
import { searchPlaces } from "./lookup";
import { suggestPlaces } from "./suggest";

/** For signed-in people only, so the app is not an open lookup relay. */
export async function locatePlace(name: string) {
  await requireUser();
  const input = z.string().trim().min(2).max(120).safeParse(name);
  return input.success ? searchPlaces(input.data) : [];
}

/** Suggestions while typing; null means suggestions are off or unavailable. */
export async function suggestPlace(text: string) {
  await requireUser();
  const input = z.string().trim().min(2).max(120).safeParse(text);
  return input.success ? suggestPlaces(input.data) : [];
}
