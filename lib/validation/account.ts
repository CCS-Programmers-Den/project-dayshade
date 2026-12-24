import { z } from "zod";
import { ALL_PERMISSIONS, ASSIGNABLE_ROLES } from "../roles.ts";

export function parsePermissionsField(raw: FormDataEntryValue | null): string[] | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

export const CreateAccountSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  role: z.enum(ASSIGNABLE_ROLES, { message: "Select a valid assignable role." }),
  permissions: z.array(z.enum(ALL_PERMISSIONS)).optional(),
});

export const ChangePasswordSchema = z
  .object({
    userId: z.string().uuid("Invalid account ID."),
    newPassword: z.string().min(8, "New password must be at least 8 characters.").max(128),
    confirmPassword: z.string().min(8, "Confirm the new password.").max(128),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const UpdateRoleStatusSchema = z.object({
  userId: z.string().uuid("Invalid account ID."),
  role: z.enum(ASSIGNABLE_ROLES, { message: "Select a valid assignable role." }),
  isActive: z.boolean(),
  permissions: z.array(z.enum(ALL_PERMISSIONS)).optional(),
});
