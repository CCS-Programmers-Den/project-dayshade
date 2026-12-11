import { z } from "zod";

export const MemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { message: "Name must be at least 2 characters." })
    .max(120, { message: "Name must be 120 characters or fewer." }),
  studentNumber: z
    .string()
    .min(10, { message: "Student number must be at least 10 digits." })
    .max(20, { message: "Student number must be 20 digits or fewer." })
    .regex(/^\d+$/, { message: "Student number must contain only numbers." }),
  course: z.enum(["BSCS", "BSIT", "BSIS"], {
    message: "Please select a valid course",
  }),
  yearLevel: z.enum(["1st Year", "2nd Year", "3rd Year", "4th Year"], {
    message: "Please select a valid year level",
  }),
  studentEmail: z
    .string()
    .max(120, { message: "Email is too long." })
    .email({ message: "Invalid email address." })
    .refine((email) => email.toLowerCase().endsWith("@student.tsu.edu.ph"), {
      message: "Email must be a valid TSU student email (@student.tsu.edu.ph)",
    }),
  fbLink: z
    .url({
      protocol: /^https?$/,
      hostname: /^(?:[\w-]+\.)?(?:facebook|fb)\.com$/i,
      message: "Enter a valid Facebook profile URL (https://facebook.com/...).",
    })
    .max(300, { message: "Facebook link is too long." }),
  team: z
    .array(z.enum(["WADT", "GDT", "CPT", "MMT", "MMP"]))
    .min(1, { message: "Please select at least one team." }),
});

export type MemberInput = z.infer<typeof MemberSchema>;
