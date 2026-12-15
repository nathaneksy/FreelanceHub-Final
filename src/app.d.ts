import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./lib/server/database.types.ts";
import type { User } from "./lib/models.ts";
import type {
  ClientAccountFlow,
  FreelancerDirectory,
  FreelancerRequestRepository,
} from "./lib/server/contracts.ts";
declare global {
  namespace App {
    interface Locals {
      user: User | null;
      supabase?: SupabaseClient<Database>;
      accountAuth?: ClientAccountFlow;
      freelancerDirectory?: FreelancerDirectory;
      freelancerRequests?: FreelancerRequestRepository;
    }
  }
}
export {};
