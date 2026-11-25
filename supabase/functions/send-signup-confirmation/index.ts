import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendApiKey = Deno.env.get('RESEND_API_KEY')!;

    const { email, redirectTo } = await req.json();
    if (!email || typeof email !== 'string') {
      return new Response(JSON.stringify({ error: 'Email is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const emailLower = email.trim().toLowerCase();
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);

    // Generate the signup confirmation link using admin API
    const { data: linkData, error: linkError } = await serviceClient.auth.admin.generateLink({
      type: 'signup',
      email: emailLower,
      password: '', // Not needed for link generation on existing user
      options: {
        redirectTo: redirectTo || `${supabaseUrl}`
      }
    });

    if (linkError) {
      console.error('Generate link error:', linkError);
      // Don't reveal whether user exists - always return success
      return new Response(JSON.stringify({ success: true }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const actionLink = linkData?.properties?.action_link;
    if (!actionLink) {
      console.error('No action link generated');
      return new Response(JSON.stringify({ success: true }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Send email via Resend
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'DASH <noreply@diux-dash.com>',
        to: [emailLower],
        subject: 'Confirm Your DASH Account',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
            <h2 style="color: #1a1a2e; margin-bottom: 16px;">Welcome to DASH</h2>
            <p style="color: #444; margin-bottom: 24px;">Thank you for signing up! Please confirm your email address by clicking the button below:</p>
            <div style="text-align: center; margin-bottom: 24px;">
              <a href="${actionLink}" 
                 style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: bold; font-size: 16px;">
                Confirm Email
              </a>
            </div>
            <p style="color: #888; font-size: 14px; margin-bottom: 8px;">This link will expire in 24 hours.</p>
            <p style="color: #888; font-size: 14px;">If you didn't create an account, please ignore this email.</p>
          </div>
        `,
      }),
    });

    if (!resendRes.ok) {
      const resendError = await resendRes.text();
      console.error('Resend error:', resendError);
      return new Response(JSON.stringify({ error: 'Failed to send confirmation email' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (err) {
    console.error('Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
