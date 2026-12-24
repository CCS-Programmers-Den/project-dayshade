"use server";

import { createClient } from "@/utils/supabase/server";

export async function getProjects() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("published_date", { ascending: false });

  if (error) {
    console.error("Error fetching projects:", error.message);
    throw new Error("Failed to fetch projects");
  }

  return data;
}

export async function getProjectsStats() {
  const supabase = await createClient();

  const [
    { count: totalProjects, error: countError },
    { data: featuredProjects, error: featuredError },
    { count: showcasesCount, error: showcaseCountError },
    { data: currentShowcase, error: showcaseError },
  ] = await Promise.all([
    supabase.from("projects").select("*", { count: "exact", head: true }),
    supabase
      .from("projects")
      .select("title, devs")
      .eq("is_featured", true)
      .order("featured_order", { ascending: true })
      .limit(3),
    supabase
      .from("projects")
      .select("*", { count: "exact", head: true })
      .eq("is_showcase", true),
    supabase
      .from("projects")
      .select("title, devs")
      .eq("is_showcase", true)
      .limit(1)
      .maybeSingle(),
  ]);

  if (countError || featuredError || showcaseCountError || showcaseError) {
    console.error("Error fetching projects stats:", { 
      countError, 
      featuredError, 
      showcaseCountError, 
      showcaseError 
    });
    return {
      totalProjects: 0,
      featuredProjects: [],
      showcasesCount: 0,
      currentShowcase: null,
    };
  }

  return {
    totalProjects: totalProjects || 0,
    featuredProjects: featuredProjects || [],
    showcasesCount: showcasesCount || 0,
    currentShowcase: currentShowcase || null,
  };
}
