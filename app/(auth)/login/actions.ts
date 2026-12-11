"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { LoginSchema, LoginState } from "@/lib/validation/auth";
import { isAdminUser } from "@/lib/admin-check";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function login(
  prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  try {
    await enforceRateLimit("login", 10, 15 * 60 * 1000);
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

  if (error || !isAdminUser(data.user)) {
    if (error) console.error("Login error:", error.message);
    if (!error && data.user) await supabase.auth.signOut();
    return { errors: {}, error: "Invalid email or password." };
  }

  revalidatePath("/admin", "layout");
  redirect("/admin");
}
