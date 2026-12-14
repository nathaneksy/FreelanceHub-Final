import {
  loadRequestForm,
  submitFreelancerRequest,
} from "../lib/server/freelancer-requests.js";

export async function load({ locals }) {
  return {
    signedIn: Boolean(locals.user),
    userName: locals.user?.name ?? null,
    ...(await loadRequestForm(locals.freelancerDirectory)),
  };
}

export const actions = { request: submitFreelancerRequest };
