import { z } from "zod";

const FileUploadSchema = z.object({
  file: z.instanceof(File).refine(
    (file) =>
      file.type === "text/csv" || file.name.toLowerCase().endsWith(".csv"),
    {
      message: "Invalid file type. Only CSV files are allowed.",
    }
  ),
});



export { FileUploadSchema };
