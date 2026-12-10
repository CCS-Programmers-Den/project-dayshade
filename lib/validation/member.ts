import { z } from "zod";

export const MemberSchema = z.object({
  name: z.string().trim().min(2, {
    message: "Name must be at least 2 characters.",
  }),
  studentNumber: z.string()
    .min(10, { message: "Student number must be at least 10 digits." })
    .regex(/^\d+$/, { message: "Student number must contain only numbers." }),
  course: z.enum(["BSCS", "BSIT", "BSIS"], {
    message: "Please select a valid course",
  }),
  yearLevel: z.enum(["1st Year", "2nd Year", "3rd Year", "4th Year"], {
    message: "Please select a valid year level",
  }),
  studentEmail: z.string()
    .email({ message: "Invalid email address." })
    .refine(
      (email) => email.endsWith("@student.tsu.edu.ph"),
      { message: "Email must be a valid TSU student email (@student.tsu.edu.ph)" }
    ),
  fbLink: z.string().url({
    message: "Invalid Facebook link.",
  }),
  team: z.array(z.enum(["WADT", "GDT", "CPT", "MMT", "MMP"]))
    .min(1, { message: "Please select at least one team." }),
});

export type MemberInput = z.infer<typeof MemberSchema>;
