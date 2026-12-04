"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { loadProfile } from "@/lib/session";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    loadProfile().then((p) => router.replace(p ? "/reading" : "/login"));
  }, [router]);
  return null;
}
