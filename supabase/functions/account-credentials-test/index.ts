import { createClient } from "https://esm.sh/@supabase/supabase-js@2.118.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Требуется авторизация" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Серверная конфигурация не завершена" }, 500);
  }

  // Проверяем JWT вызывающего пользователя обычным anon-клиентом.
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = authorization.slice("Bearer ".length);
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Недействительная сессия" }, 401);

  // getUser(jwt) verifies the signature and current Auth user. Read only the
  // session_id claim from that already-verified JWT, then confirm it still
  // exists in auth.sessions through a service-role-only RPC.
  let sessionId: string | null = null;
  try {
    const payloadPart = token.split(".")[1];
    if (payloadPart) {
      const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
      const payload = JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
      if (typeof payload.session_id === "string") sessionId = payload.session_id;
    }
  } catch {
    return json({ error: "Не удалось проверить идентификатор сессии" }, 401);
  }
  if (!sessionId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
    return json({ error: "В JWT отсутствует корректный идентификатор сессии" }, 401);
  }

  // Service role используется только на сервере, никогда в браузере.
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: activeSession, error: activeSessionError } = await admin.rpc("is_auth_session_active_for_user", {
    p_session_id: sessionId,
    p_user_id: authData.user.id,
  });
  if (activeSessionError) return json({ error: "Не удалось проверить активность сессии" }, 503);
  if (activeSession !== true) return json({ error: "Сессия отозвана или истекла", code: "AUTH_SESSION_REVOKED" }, 401);

  const { data: actor, error: actorError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (actorError) return json({ error: "Не удалось проверить права аккаунта" }, 500);
  if (!actor || !["developer", "admin"].includes(actor.role)) {
    return json({ error: "Недостаточно прав" }, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Некорректный JSON" }, 400);
  }


  if(actor.role!=="developer")return json({error:"Недостаточно прав"},403);
  if(!body||!["get_credentials","update_credentials"].includes(String(body.action)))return json({error:"Неизвестное действие"},400);
  const id=typeof body.user_id==="string"?body.user_id:"";
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||id===authData.user.id)return json({error:"Некорректный аккаунт сотрудника"},400);
  const {data:target,error:targetError}=await admin.from("profiles").select("id,display_name,role").eq("id",id).maybeSingle();
  if(targetError)return json({error:"Не удалось проверить профиль"},500);
  if(!target||!["employee","assistant"].includes(target.role))return json({error:"Разрешено только для сотрудников и помощников"},403);
  const {data:record,error:readError}=await admin.auth.admin.getUserById(id);
  if(readError||!record.user)return json({error:"Аккаунт не найден"},404);
  const user=record.user;
  const normalize=(s:string)=>s.trim().normalize("NFC").toLowerCase();
  const validLogin=(s:string)=>s.length>=1&&s.length<=64&&!/[\s@\x00-\x1f\x7f]/.test(s);
  async function emailOf(s:string){
    const n=normalize(s);
    if(n==="цгиспл-карасук")return "cgspl-karasuk@accounts.invalid";
    if(n==="цгиспл-тимашевск")return "cgspl-timashevsk@accounts.invalid";
    const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(n));
    return "u"+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("").slice(0,63)+"@accounts.invalid";
  }
  const email=String(user.email||"").toLowerCase();
  const named=/^(?:u[0-9a-f]{63}|cgspl-karasuk|cgspl-timashevsk)@accounts\.invalid$/.test(email);
  let currentLogin:string|null=null;
  if(named){
    const candidates=[user.app_metadata?.tmh_login,target.display_name,user.user_metadata?.display_name,
      email==="cgspl-karasuk@accounts.invalid"?"ЦГиСПЛ-Карасук":email==="cgspl-timashevsk@accounts.invalid"?"ЦГиСПЛ-Тимашевск":null];
    for(const c of candidates)if(typeof c==="string"&&validLogin(c)&&await emailOf(c)===email){currentLogin=c;break;}
  }else if(email)currentLogin=email;
  const revision=String(user.updated_at||"")+"|"+email;
  if(body.action==="get_credentials")return json({login:currentLogin,can_change_login:named,revision,display_name:target.display_name});
  if(body.revision!==revision)return json({error:"Аккаунт изменился. Откройте настройки заново."},409);
  const login=typeof body.login==="string"?body.login.trim():"";
  const password=typeof body.password==="string"?body.password:"";
  if(login&&(!named||!validLogin(login)))return json({error:"Логин: от 1 до 64 символов без пробелов и @"},400);
  if(password&&(password.length<8||password.length>128))return json({error:"Пароль должен содержать от 8 до 128 символов"},400);
  const nextEmail=login?await emailOf(login):email,rename=nextEmail!==email;
  if(!rename&&!password)return json({error:"Нет изменений"},400);
  if(rename&&((normalize(login)==="цгиспл-карасук"&&!normalize(target.display_name||"").includes("карасук"))||
      (normalize(login)==="цгиспл-тимашевск"&&!normalize(target.display_name||"").includes("тимашевск"))))
    return json({error:"Этот логин закреплён за другим центром"},409);
  const {data:latest,error:latestError}=await admin.from("profiles").select("role").eq("id",id).maybeSingle();
  if(latestError||!latest||!["employee","assistant"].includes(latest.role))return json({error:"Права аккаунта изменились"},409);
  const attributes: { email?:string; email_confirm?:boolean; app_metadata?:Record<string,unknown>; password?:string }={};
  if(rename){attributes.email=nextEmail;attributes.email_confirm=true;attributes.app_metadata={...user.app_metadata,tmh_login:login};}
  if(password)attributes.password=password;
  const {data:updated,error:updateError}=await admin.auth.admin.updateUserById(id,attributes);
  if(updateError||updated.user?.id!==id){
    const msg=String(updateError?.message||"");
    return json({error:/already|duplicate|registered|unique/i.test(msg)?"Этот логин уже занят.":"Не удалось изменить данные входа. Проверьте логин и требования к паролю."},409);
  }
  const {error:revokeError}=await admin.rpc("revoke_auth_sessions_for_user",{p_user_id:id});
  console.info("tmh test credential update",{actor:authData.user.id,target:id,login_changed:rename,password_changed:!!password,sessions_revoked:!revokeError});
  return json({success:true,login:rename?login:currentLogin,login_changed:rename,password_changed:!!password,sessions_revoked:!revokeError});
});
