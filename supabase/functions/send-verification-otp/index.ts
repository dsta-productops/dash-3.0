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
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // Get user from auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { email } = await req.json();
    if (!email || typeof email !== 'string') {
      return new Response(JSON.stringify({ error: 'Email is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const emailLower = email.trim().toLowerCase();
    const domain = emailLower.split('@')[1];
    if (!domain) {
      return new Response(JSON.stringify({ error: 'Invalid email format' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Server-side domain validation
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);

    // Ensure profile exists (handles case where trigger didn't fire)
    const { error: upsertError } = await serviceClient
      .from('profiles')
      .upsert(
        { id: user.id, email: user.email },
        { onConflict: 'id', ignoreDuplicates: true }
      );
    if (upsertError) {
      console.error('Profile upsert error:', upsertError);
    }
    const { data: allowedDomains } = await serviceClient
      .from('allowed_email_domains')
      .select('domain');

    const isAllowed = allowedDomains?.some((d: any) => d.domain === domain);
    if (!isAllowed) {
      return new Response(JSON.stringify({ error: 'Email domain is not allowed. Please use an approved domain.' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Check if this work email is already verified by another user
    // Allow specific emails to be used across multiple accounts
    const multiAccountEmails = ['lkeean@dsta.gov.sg'];
    
    if (!multiAccountEmails.includes(emailLower)) {
      const { data: existingProfile } = await serviceClient
        .from('profiles')
        .select('id, display_name')
        .eq('work_email', emailLower)
        .eq('email_verified', true)
        .neq('id', user.id)
        .limit(1);

      if (existingProfile && existingProfile.length > 0) {
        return new Response(JSON.stringify({ 
          error: 'This work email is already associated with another account. Please use a different work email or sign in with the account linked to this email.',
          code: 'EMAIL_ALREADY_USED'
        }), {
          status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    // Rate limit: max 3 attempts per 10 min
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: recentAttempts } = await serviceClient
      .from('email_verifications')
      .select('id')
      .eq('user_id', user.id)
      .gte('created_at', tenMinAgo);

    if (recentAttempts && recentAttempts.length >= 3) {
      return new Response(JSON.stringify({ error: 'Too many attempts. Please wait 10 minutes.' }), {
        status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Generate 6-digit OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));

    // Hash with SHA-256
    const encoder = new TextEncoder();
    const data = encoder.encode(otp);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashedOtp = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    // Store verification record
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const { error: insertError } = await serviceClient
      .from('email_verifications')
      .insert({
        user_id: user.id,
        verification_email: emailLower,
        otp_code: hashedOtp,
        expires_at: expiresAt,
        verified: false,
      });

    if (insertError) {
      console.error('Insert error:', insertError);
      return new Response(JSON.stringify({ error: 'Failed to create verification' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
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
        subject: 'Your DASH Verification Code',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
            <h2 style="color: #1a1a2e; margin-bottom: 16px;">Email Verification</h2>
            <p style="color: #444; margin-bottom: 24px;">Your verification code is:</p>
            <div style="background: #f4f4f8; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 24px;">
              <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1a1a2e;">${otp}</span>
            </div>
            <p style="color: #888; font-size: 14px;">This code expires in 10 minutes. If you didn't request this, please ignore this email.</p>
          </div>
        `,
      }),
    });

    if (!resendRes.ok) {
      const resendError = await resendRes.text();
      console.error('Resend error:', resendError);
      return new Response(JSON.stringify({ error: 'Failed to send verification email' }), {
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
