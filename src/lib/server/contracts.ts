/** Integration targets for the server providers. */
export type Role = "freelancer" | "client";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}
export interface AuthProvider {
  getUser(request: Request): Promise<User | null>;
  register(input: {
    name: string;
    email: string;
    password: string;
    invitation?: string;
  }): Promise<void>;
  signIn(input: { email: string; password: string }): Promise<void>;
  signOut(request: Request): Promise<void>;
}
export interface WorkspaceRepository {
  listClients(ownerId: string): Promise<unknown[]>;
  listProjects(user: User): Promise<unknown[]>;
  getProject(user: User, projectId: string): Promise<unknown | null>;
  listVisibleWork(user: User, projectId: string): Promise<unknown[]>;
  listMessages(user: User, projectId: string): Promise<unknown[]>;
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
      wireframeImages?: { id: string; name: string; url: string }[];
      styleGuide?: RequestStyleGuide | null;
    }[]
  >;
  /** Pending requests open to this freelancer and requests they already accepted. */
  listForFreelancer(freelancerId: string): Promise<
    {
      id: string;
      status: FreelancerRequestStatus;
      purpose: string;
      audience: string;
    }[]
  >;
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
// Agree on schema/IDs, then replace unknown results with shared domain types
// and add explicit mutation methods. Keep authorization in the server layer.
