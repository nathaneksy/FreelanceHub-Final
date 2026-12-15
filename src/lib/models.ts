import type { Snippet } from "svelte";
export type Role = "client" | "freelancer";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}
export interface Client {
  id: string;
  owner_id: string;
  user_id: string | null;
  name: string;
  email: string;
  archived: boolean;
  created_at?: string;
}
export interface Project {
  id: string;
  owner_id: string;
  client_id: string;
  request_id?: string | null;
  name: string;
  description: string;
  status: "Planning" | "In progress" | "In review" | "Completed";
  start_date?: string | null;
  deadline: string | null;
  progress: number;
  archived: boolean;
  created_at?: string;
}
export type ProjectView = Project & {
  client_name: string;
  client_archived: boolean;
};
export interface Task {
  id: string;
  project_id: string;
  title: string;
  type: "Task" | "Milestone";
  due: string | null;
  visible: boolean;
  done: boolean;
  created_at?: string;
}
export interface Message {
  id: string;
  project_id: string;
  sender_id: string;
  content: string;
  created_at?: string;
  edited_at?: string | null;
}
export type MessageView = Message & { sender: string; created: string };
export interface RequestForm {
  submissionId: string;
  freelancers: { id: string; name: string }[];
}
export interface FormFeedback {
  error?: string;
  errors?: Partial<Record<"name" | "email" | "password", string>>;
  values?: { name: string; email: string; role?: Role };
  confirmationRequired?: boolean;
  needsAccount?: boolean;
  invitation?: string;
  clientId?: string;
  acceptedRequestId?: string;
  styleGuideRequestId?: string;
  styleGuideSaved?: boolean;
  expired?: boolean;
  updated?: boolean;
  submitted?: boolean;
}
export interface WorkspaceData {
  user: User;
  owner: boolean;
  clients: Client[];
  projects: ProjectView[];
  project: ProjectView | null | undefined;
  tasks: Task[];
  messages: MessageView[];
  isPreview: boolean;
  canWrite: boolean;
  view: string;
  requestForm?: RequestForm;
}
export interface WorkspaceProps {
  data: WorkspaceData;
  form?: FormFeedback | null;
}
export interface Proposal {
  id: string;
  status: "pending" | "accepted";
  projectName?: string | null;
  clientName?: string | null;
  preferredFreelancerName?: string | null;
  acceptedFreelancer?: { id: string; name: string } | null;
  brief: Record<string, string>;
  wireframeImages?: { id: string; name: string; url: string | null }[];
  styleGuide?: Record<string, string>;
}
export interface LayoutProps {
  name: string;
  owner: boolean;
  view: string;
  projectOpen?: boolean;
  isPreview?: boolean;
  activeProjectCount?: number | null;
  children: Snippet;
}
