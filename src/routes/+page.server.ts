import type { RequestEvent } from "@sveltejs/kit";
import {
  loadRequestForm,
  submitFreelancerRequest,
} from "../lib/server/freelancer-requests.ts";

export async function load({ locals }: RequestEvent) {
  return {
    signedIn: Boolean(locals.user),
    userName: locals.user?.name ?? null,
    ...(await loadRequestForm(locals.freelancerDirectory)),
  };
}

export const actions = { request: submitFreelancerRequest };
