import { createClient } from "@/utils/supabase/server";
import { isAdminUser } from "@/lib/admin-check";

export { isAdminUser };

export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!isAdminUser(user)) throw new Error("Unauthorized");
  return supabase;
}
