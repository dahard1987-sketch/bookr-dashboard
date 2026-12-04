"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export type Role = "teacher" | "student" | "parent" | "director";
export type Profile = {
  user_id: string;
  login_id: string;
  role: Role;
  display_name: string;
  teacher_id: string | null;
  student_id: string | null;
};

export const STAFF: Role[] = ["teacher", "director"];
export const ROLE_LABEL: Record<Role, string> = { teacher: "선생님", student: "학생", parent: "학부모", director: "원장" };

let cached: Profile | null | undefined;

export async function loadProfile(): Promise<Profile | null> {
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return (cached = null);
  if (cached && cached.user_id === s.session.user.id) return cached;
  const { data } = await supabase.from("profiles").select("*").eq("user_id", s.session.user.id).maybeSingle();
  return (cached = (data as Profile) ?? null);
}

export async function signOut() {
  cached = null;
  await supabase.auth.signOut();
}

/** 현재 로그인 프로필. undefined = 확인 중, null = 로그인 안 됨 */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null | undefined>(cached);
  useEffect(() => {
    let alive = true;
    loadProfile().then((p) => alive && setProfile(p));
    const { data } = supabase.auth.onAuthStateChange(() => {
      cached = undefined;
      loadProfile().then((p) => alive && setProfile(p));
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return profile;
}
