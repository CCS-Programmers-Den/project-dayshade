"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { LoginSchema, LoginState } from "@/lib/validation/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { resolveUserRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function login(
  prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const rawEmail = typeof formData.get("email") === "string" ? String(formData.get("email")) : undefined;
  try {
    await enforceRateLimit("login", 10, 15 * 60 * 1000, rawEmail);
  } catch (e) {
    return { errors: {}, error: (e as Error).message };
  }

  const validatedFields = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const { email, password } = validatedFields.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    if (error) console.error("Login error:", error.message);
    return { errors: {}, error: "Invalid email or password." };
  }

  const role = await resolveUserRole(supabase, data.user);
  if (!role) {
    await supabase.auth.signOut();
    return { errors: {}, error: "Invalid email or password." };
  }

  await logAudit(
    { supabase, user: data.user, role, email: data.user.email ?? email },
    { action: "auth.login", entityType: "auth", entityId: data.user.id }
  );

  revalidatePath("/admin", "layout");
  redirect("/admin");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/admin", "layout");
  redirect("/login");
}
