"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import DelProjectButton from "./DelProjectButton";
import { addProject } from "@/lib/projects/postProjects";
import { updateProject } from "@/lib/projects/updateProjects";
import { getProjects } from "@/lib/projects/getProjects";
import { ProjectSchema } from "@/lib/validation/project";

type ProjectFormDialogProps = {
  project?: any;
  onSuccess?: () => void;
};

function getDefaults(project?: any): z.infer<typeof ProjectSchema> {
  return {
    Title: project?.title || "",
    Image: project?.image_url || "",
    Developers: project?.devs?.join(", ") || "",
    Tags: project?.tags?.join(", ") || "",
    YTLinks: project?.embed_link || "",
    SiteURL: project?.site_link || "",
    PublishedDate: project?.published_date || "",
    Description: project?.description || "",
    MonthlyShowcase: project?.is_monthly ?? false,
    FeaturedShowcase: project?.is_featured ?? false,
    CurrentShowcase: project?.is_showcase ?? false,
    FeaturedOrder: project?.featured_order?.toString() || "",
  };
}

export default function ProjectFormDialog({
  project,
  onSuccess,
}: ProjectFormDialogProps) {
  const isEdit = Boolean(project?.id);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [featuredProjects, setFeaturedProjects] = useState<any[]>([]);
  const [usedOrders, setUsedOrders] = useState<number[]>([]);

  const form = useForm<z.infer<typeof ProjectSchema>>({
    resolver: zodResolver(ProjectSchema),
    defaultValues: getDefaults(project),
    mode: "onChange",
  });

  useEffect(() => {
    if (!open) return;
    form.reset(getDefaults(project));
    getProjects()
      .then((data) => {
        const featured = data.filter(
          (p: any) => p.is_featured && (!isEdit || p.id !== project.id)
        );
        setFeaturedProjects(featured);
        setUsedOrders(featured.map((p: any) => p.featured_order).filter(Boolean));
      })
      .catch((error) => console.error(error));
  }, [open, project, isEdit, form]);

  async function onSubmit(values: z.infer<typeof ProjectSchema>) {
    try {
      setLoading(true);
      const formData = new FormData();
      Object.entries(values).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, value as any);
        }
      });

      if (isEdit) {
        if (typeof values.Image === "string") {
          formData.append("ImageURL", values.Image);
        }
        await updateProject(project.id, formData);
        toast.success("Project updated successfully!");
      } else {
        await addProject(formData);
        toast.success("Project added successfully!");
        form.reset();
      }

      setOpen(false);
      onSuccess?.();
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button variant="secondary" size="sm" className="rounded-full px-4">
            Edit
          </Button>
        ) : (
          <Button size="lg" className="rounded-xl">
            Add Project +
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader className="flex items-center">
          <DialogTitle className="text-primary font-bold">
            {isEdit ? "Edit Project" : "ADD PROJECT"}
          </DialogTitle>
        </DialogHeader>

        <Card>
          <CardContent>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="flex flex-col gap-6"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="Title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-primary font-bold">
                          Title*
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Enter project title"
                            className="placeholder:text-muted-foreground"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="PublishedDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-primary font-bold">
                          Published Date*
                        </FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="Tags"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-primary font-bold">
                          Tags*
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Gaming, WebDev"
                            className="placeholder:text-muted-foreground"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="Developers"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-primary font-bold">
                          Developers*
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Alice, Bob"
                            className="placeholder:text-muted-foreground"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="Image"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-primary font-bold">
                          Project Image
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) field.onChange(file);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="YTLinks"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-primary font-bold">
                          YouTube Link
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="https://youtube.com/embed/..."
                            className="placeholder:text-muted-foreground"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="SiteURL"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-primary font-bold">
                          Website URL
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="https://example.com"
                            className="placeholder:text-muted-foreground"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="Description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-primary font-bold">
                        Description*
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Enter project description"
                          className="resize-y min-h-[120px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="CurrentShowcase"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-md border p-3">
                        <FormLabel className="text-primary font-bold">
                          Current Showcase
                        </FormLabel>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="MonthlyShowcase"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-md border p-3">
                        <FormLabel className="text-primary font-bold">
                          Monthly Showcase
                        </FormLabel>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="FeaturedShowcase"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-md border p-3">
                        <FormLabel className="text-primary font-bold">
                          Featured Showcase
                        </FormLabel>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            disabled={featuredProjects.length >= 3 && !field.value}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </section>

                <FormField
                  control={form.control}
                  name="FeaturedOrder"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-primary font-bold">
                        Featured Order (1, 2, or 3)
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="1"
                          max="3"
                          placeholder="e.g., 1, 2, or 3"
                          disabled={!form.watch("FeaturedShowcase")}
                          className="placeholder:text-muted-foreground"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                      {usedOrders.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Orders in use: {usedOrders.join(", ")}
                        </p>
                      )}
                    </FormItem>
                  )}
                />

                <DialogFooter className="flex flex-row items-center justify-end gap-2">
                  {isEdit && (
                    <DelProjectButton id={project.id} onSuccess={onSuccess} />
                  )}
                  <Button
                    type="submit"
                    disabled={(!isEdit && !form.formState.isValid) || loading}
                  >
                    {loading
                      ? "Saving..."
                      : isEdit
                        ? "Save Changes"
                        : "Add Project"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </CardContent>
        </Card>
      </DialogContent>
    </Dialog>
  );
}
