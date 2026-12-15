import type { Client, Project, Task, Message, Role } from "../models.ts";
import type { FreelancerRequestBrief, RequestStyleGuide } from "./contracts.ts";
type Table<
  Row,
  Insert = Partial<Row>,
  Relationships extends {
    foreignKeyName: string;
    columns: string[];
    isOneToOne: boolean;
    referencedRelation: string;
    referencedColumns: string[];
  }[] = [],
> = {
  Row: { [K in keyof Row]: Row[K] };
  Insert: { [K in keyof Insert]: Insert[K] };
  Update: Partial<{ [K in keyof Row]: Row[K] }>;
  Relationships: Relationships;
};
type Profile = {
  id: string;
  name: string;
  role: Role;
  discoverable: boolean;
  created_at: string;
};
type Request = {
  id: string;
  client_id: string;
  submission_id: string;
  brief: FreelancerRequestBrief;
  preferred_freelancer_id: string | null;
  accepted_freelancer_id: string | null;
  status: "pending" | "accepted";
  ready: boolean;
  style_guide: RequestStyleGuide | null;
  created_at: string;
};
type Wireframe = {
  id: string;
  request_id: string;
  object_path: string;
  name: string;
};
type Fn<Args, Returns> = { Args: Args; Returns: Returns };
export interface Database {
  public: {
    Tables: {
      profiles: Table<Profile>;
      clients: Table<Client>;
      projects: Table<
        Project,
        Partial<Project>,
        [
          {
            foreignKeyName: "projects_client_id_owner_id_fkey";
            columns: ["client_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "owner_id"];
          },
        ]
      >;
      tasks: Table<Task>;
      messages: Table<Message>;
      freelancer_requests: Table<Request>;
      wireframes: Table<
        Wireframe,
        Partial<Wireframe>,
        [
          {
            foreignKeyName: "wireframes_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "freelancer_requests";
            referencedColumns: ["id"];
          },
        ]
      >;
    };
    Views: Record<never, never>;
    Functions: {
      selectable_freelancers: Fn<
        Record<never, never>,
        { id: string; name: string }[]
      >;
      freelancer_request_summaries: Fn<
        Record<never, never>,
        {
          id: string;
          status: "pending" | "accepted";
          purpose: string;
          audience: string;
        }[]
      >;
      freelancer_proposals: Fn<
        Record<never, never>,
        {
          id: string;
          status: "pending" | "accepted";
          project_name: string;
          client_name: string | null;
          preferred_freelancer_name: string | null;
          brief: FreelancerRequestBrief;
          wireframe_images: { id: string; name: string; object_path: string }[];
        }[]
      >;
      accept_freelancer_request: Fn<{ request: string }, boolean>;
      save_request_style_guide: Fn<
        { request: string; guide: RequestStyleGuide },
        boolean
      >;
      create_client_invitation: Fn<{ client: string }, string>;
      claim_client_invitation: Fn<{ token: string }, boolean>;
      project_message_feed: Fn<
        { project: string },
        (Message & { sender: string; created: string })[]
      >;
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}
