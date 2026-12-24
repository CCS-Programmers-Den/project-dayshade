"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import { FileUploadSchema } from "@/lib/validation/file-upload";
import { useForm } from "react-hook-form";
import { updateLeaderboards } from "@/lib/data/leaderboard-update";

export default function FileUploadForms({
  leaderboardId,
}: {
  leaderboardId?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [hasFile, setHasFile] = useState(false);
  const router = useRouter();

  const form = useForm<z.infer<typeof FileUploadSchema>>({
    resolver: zodResolver(FileUploadSchema),
    defaultValues: {
      file: undefined,
    },
  });

  async function onSubmit(data: z.infer<typeof FileUploadSchema>) {
    try {
      setLoading(true);
      await updateLeaderboards(data.file, leaderboardId);
      toast.success("Leaderboard CSV uploaded successfully");
      form.reset();
      setHasFile(false);
      router.refresh();
    } catch (error) {
      toast.error("File upload failed", {
        description: (error as Error).message,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={(...args) => void form.handleSubmit(onSubmit)(...args)}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="file"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Choose CSV file</FormLabel>
              <FormControl>
                <Input
                  type="file"
                  accept=".csv"
                  className="cursor-pointer"
                  aria-label="Upload CSV file"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    setHasFile(Boolean(f));
                    field.onChange(f);
                  }}
                />
              </FormControl>
              <FormDescription>
                Columns required: <code>rank</code>, <code>name</code>, <code>points</code> (max 512KB)
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={!hasFile || loading}>
            {loading ? "Uploading..." : "Upload CSV"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
