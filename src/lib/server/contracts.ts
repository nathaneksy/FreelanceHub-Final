/** Current server-provider contracts. See docs/BACKEND_WORKFLOW.md. */
export type Role = "freelancer" | "client";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}
/** Request-scoped. Successful outcomes mean the adapter has set session cookies. */
export interface ClientAccountFlow {
  signIn(input: { email: string; password: string }): Promise<User | null>;
  registerClient(input: {
    name: string;
    email: string;
    password: string;
    returnTo: string;
  }): Promise<"signed-in" | "confirmation-required" | "rejected">;
  registerFreelancer(input: {
    name: string;
    email: string;
    password: string;
    returnTo: string;
  }): Promise<"signed-in" | "confirmation-required" | "rejected">;
}

export type FreelancerRequestBrief = Record<
  keyof typeof import("../request-flow.js").requestFieldLabels,
  string
> & { projectName?: string };

export interface FreelancerOption {
  id: string;
  name: string;
}

export interface FreelancerDirectory {
  /** Only registered freelancers who are publicly selectable. */
  listSelectable(): Promise<FreelancerOption[]>;
}

export type FreelancerRequestStatus = "pending" | "accepted";

export type RequestStyleGuide = Record<
  keyof typeof import("../request-flow.js").styleGuideFieldLabels,
  string
>;

export interface FreelancerRequestRepository {
  /** Create a pending request. Repeating a client submission ID keeps the original. */
  createForClient(
    clientId: string,
    submissionId: string,
    brief: FreelancerRequestBrief,
    options: {
      preferredFreelancer: FreelancerOption | null;
      wireframeImages: File[];
    },
  ): Promise<void>;
  /** Return only the account's own requests, newest first. */
  listForClient(clientId: string): Promise<
    {
      id: string;
      brief: FreelancerRequestBrief;
      status?: FreelancerRequestStatus;
      preferredFreelancer?: FreelancerOption | null;
      acceptedFreelancer?: FreelancerOption | null;
      wireframeImages?: { id: string; name: string; url: string | null }[];
      styleGuide?: RequestStyleGuide | null;
    }[]
  >;
  /** Pending requests open to this freelancer and requests they already accepted. */
  listForFreelancer(freelancerId: string): Promise<{
    detailsAvailable: boolean;
    requests: {
      id: string;
      status: FreelancerRequestStatus;
      projectName: string;
      clientName: string | null;
      preferredFreelancerName: string | null;
      brief: Partial<FreelancerRequestBrief>;
      wireframeImages: { id: string; name: string; url: string | null }[];
    }[];
  }>;
  /** Atomically claim a pending, eligible request. Return false when unavailable. */
  acceptForFreelancer(
    freelancerId: string,
    requestId: string,
  ): Promise<boolean>;
  /** Update only an accepted request owned by this client. */
  saveStyleGuideForClient(
    clientId: string,
    requestId: string,
    styleGuide: RequestStyleGuide,
  ): Promise<boolean>;
}
// All persisted IDs are UUID strings. Bind providers to the verified request user.
// Ownership and assignment are enforced by request guards and database RLS/RPCs.
