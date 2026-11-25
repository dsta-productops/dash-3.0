import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await anonClient.auth.getClaims(token);

    if (claimsError || !claimsData?.claims?.sub) {
      console.error("delete-team-member auth failed", claimsError);
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const userId = claimsData.claims.sub as string;

    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);

    const { data: roleData, error: roleError } = await serviceClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "superadmin")
      .maybeSingle();

    if (roleError) {
      console.error("delete-team-member role lookup failed", roleError);
      return jsonResponse({ error: "Unable to verify permissions" }, 500);
    }

    if (!roleData) {
      return jsonResponse({ error: "Forbidden: superadmin only" }, 403);
    }

    const { memberId } = await req.json();
    if (!memberId) {
      return jsonResponse({ error: "memberId is required" }, 400);
    }

    console.log("delete-team-member request", { memberId, requestedBy: userId });

    const { data: member, error: memberError } = await serviceClient
      .from("nominal_roll")
      .select("email_address")
      .eq("id", memberId)
      .maybeSingle();

    if (memberError) {
      console.error("delete-team-member member lookup failed", memberError);
      return jsonResponse({ error: "Failed to load member record" }, 500);
    }

    const { error: projectAssignmentsError } = await serviceClient
      .from("project_team_members")
      .delete()
      .eq("team_member_id", memberId);

    if (projectAssignmentsError) {
      console.error("delete-team-member project assignment cleanup failed", projectAssignmentsError);
      return jsonResponse({ error: "Failed to remove project assignments" }, 500);
    }

    const { error: objectivesError } = await serviceClient
      .from("objectives")
      .update({ owner_id: null })
      .eq("owner_id", memberId);

    if (objectivesError) {
      console.error("delete-team-member objective cleanup failed", objectivesError);
      return jsonResponse({ error: "Failed to remove objective ownership" }, 500);
    }

    const { error: keyResultsError } = await serviceClient
      .from("key_results")
      .update({ owner_id: null })
      .eq("owner_id", memberId);

    if (keyResultsError) {
      console.error("delete-team-member key result cleanup failed", keyResultsError);
      return jsonResponse({ error: "Failed to remove key result ownership" }, 500);
    }

    const { error: nominalRollDeleteError } = await serviceClient
      .from("nominal_roll")
      .delete()
      .eq("id", memberId);

    if (nominalRollDeleteError) {
      console.error("delete-team-member nominal roll delete failed", nominalRollDeleteError);
      return jsonResponse({ error: "Failed to delete nominal roll record" }, 500);
    }

    if (member?.email_address) {
      const { data: profiles, error: profilesLookupError } = await serviceClient
        .from("profiles")
        .select("id")
        .or(`email.eq.${member.email_address},work_email.eq.${member.email_address}`);

      if (profilesLookupError) {
        console.error("delete-team-member profile lookup failed", profilesLookupError);
        return jsonResponse({ error: "Failed to find linked profile" }, 500);
      }

      if (profiles?.length) {
        for (const profile of profiles) {
          const { error: userRolesDeleteError } = await serviceClient
            .from("user_roles")
            .delete()
            .eq("user_id", profile.id);

          if (userRolesDeleteError) {
            console.error("delete-team-member user role delete failed", userRolesDeleteError);
            return jsonResponse({ error: "Failed to delete user role" }, 500);
          }

          const { error: profileDeleteError } = await serviceClient
            .from("profiles")
            .delete()
            .eq("id", profile.id);

          if (profileDeleteError) {
            console.error("delete-team-member profile delete failed", profileDeleteError);
            return jsonResponse({ error: "Failed to delete user profile" }, 500);
          }

          const { error: authDeleteError } = await serviceClient.auth.admin.deleteUser(profile.id);

          if (authDeleteError) {
            console.error("delete-team-member auth user delete failed", authDeleteError);
            return jsonResponse({ error: "Failed to delete auth account" }, 500);
          }
        }
      }
    }

    return jsonResponse({ success: true });
  } catch (error) {
    console.error("Error deleting team member:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
});
