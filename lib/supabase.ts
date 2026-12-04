import { createClient } from "@supabase/supabase-js";

// 공개용 키(publishable). 데이터 보호는 DB의 행 단위 보안(RLS)이 맡는다.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wmotpbxzvmgpbpwzeetj.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_Xzbac33RNksQLtZeV2c72A_fCuzIGKg";

export const supabase = createClient(URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "mpick-auth" },
});

/** 아이디 → 로그인용 내부 이메일 */
export const loginEmail = (id: string) => `${id.trim().toLowerCase()}@mpick.local`;
