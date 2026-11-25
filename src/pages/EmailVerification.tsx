// @ts-nocheck
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { toast } from 'sonner';
import { ArrowLeft, Loader2, Mail, Shield } from 'lucide-react';
import dashIcon from '@/assets/dash-icon.png';

const EmailVerification: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, supabaseUser, isEmailVerified, isOnboarded, isLoading } = useAuth();
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [allowedDomains, setAllowedDomains] = useState<string[]>([]);
  const [domainError, setDomainError] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCountdown = useCallback(() => {
    setResendCountdown(120);
    if (countdownRef.current) clearInterval(countdownRef.current);
    countdownRef.current = setInterval(() => {
      setResendCountdown((prev) => {
        if (prev <= 1) {
          if (countdownRef.current) clearInterval(countdownRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isLoading && supabaseUser && isEmailVerified) {
      navigate(isOnboarded ? '/' : '/onboarding', { replace: true });
    }
  }, [isEmailVerified, isLoading, isOnboarded, navigate, supabaseUser]);

  useEffect(() => {
    const fetchDomains = async () => {
      const { data } = await supabase.from('allowed_email_domains').select('domain');
      if (data) setAllowedDomains(data.map((d: any) => d.domain));
    };

    fetchDomains();
  }, []);

  const validateDomain = (emailValue: string) => {
    const domain = emailValue.trim().toLowerCase().split('@')[1];
    if (!domain) return false;
    return allowedDomains.includes(domain);
  };

  const handleSendOtp = async () => {
    setDomainError('');
    const trimmed = email.trim().toLowerCase();

    if (!trimmed || !trimmed.includes('@')) {
      setDomainError('Please enter a valid email address.');
      return;
    }

    if (!validateDomain(trimmed)) {
      setDomainError('Please use an email from an approved domain.');
      return;
    }

    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        'https://oewmlnihqntebpmbjazs.supabase.co/functions/v1/send-verification-otp',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ email: trimmed }),
        }
      );
      const result = await res.json();
      if (!res.ok) {
        if (result.code === 'EMAIL_ALREADY_USED') {
          setDomainError('This work email is already in use. Please use a different work email or sign in with the account linked to this email.');
        } else {
          toast.error(result.error || 'Failed to send verification code');
        }
      } else {
        toast.success('Verification code sent! Check your email.');
        setStep('otp');
        startCountdown();
      }
    } catch {
      toast.error('Failed to send verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCountdown > 0) return;
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        'https://oewmlnihqntebpmbjazs.supabase.co/functions/v1/send-verification-otp',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ email: email.trim().toLowerCase() }),
        }
      );
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || 'Failed to resend verification code');
      } else {
        toast.success('Verification code resent!');
        setOtp('');
        startCountdown();
      }
    } catch {
      toast.error('Failed to resend verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) {
      toast.error('Please enter the full 6-digit code.');
      return;
    }

    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        'https://oewmlnihqntebpmbjazs.supabase.co/functions/v1/verify-otp',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ otp_code: otp }),
        }
      );
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || 'Verification failed');
      } else {
        toast.success('Email verified successfully!');
        window.location.href = isOnboarded ? '/' : '/onboarding';
      }
    } catch {
      toast.error('Verification failed');
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#0F172A' }}>
        <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
      </div>
    );
  }
  if (!supabaseUser) {
    return <Navigate to={isAuthenticated ? "/verify-email" : "/login"} replace />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: '#0F172A' }}>
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-white/10 p-8 backdrop-blur-sm" style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }}>
          <div className="flex flex-col items-center mb-6">
            <img src={dashIcon} alt="DASH Logo" className="h-12 w-12 mb-4 rounded-lg" />
            <h1 className="text-2xl font-semibold text-white">Verify Your Email</h1>
            <p className="text-white/60 text-sm mt-1 text-center">
              Enter your work email to verify your identity
            </p>
          </div>

          {step === 'email' ? (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-white/80 mb-1.5 block">Work Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                  <Input
                    type="email"
                    placeholder="Enter your work email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setDomainError('');
                    }}
                    className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-white/30 focus:border-blue-400 focus:ring-blue-400/20"
                    onKeyDown={(e) => e.key === 'Enter' && handleSendOtp()}
                  />
                </div>
                {domainError && (
                  <div>
                    <p className="text-red-400 text-xs mt-1.5">{domainError}</p>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        await supabase.auth.signOut();
                        navigate('/login', { replace: true });
                      }}
                      className="w-full mt-3 border-white/20 text-white hover:bg-white/10"
                    >
                      <ArrowLeft className="w-4 h-4 mr-2" />
                      Back to Login
                    </Button>
                  </div>
                )}
              </div>

              <Button onClick={handleSendOtp} disabled={loading || !email.trim()} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Send Verification Code
              </Button>

              <p className="text-white/40 text-xs text-center mt-2">
                Request for email domain approval?{' '}
                <a
                  href="mailto:diux.product.acc1@gmail.com?subject=Email%20Domain%20Approval%20Request"
                  className="underline hover:text-white/70"
                >
                  Click here
                </a>
                .
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-white/80 mb-1.5 block text-center">
                  Enter the 6-digit code sent to <span className="font-semibold text-white">{email}</span>
                </label>
                <div className="flex justify-center mt-3">
                  <InputOTP maxLength={6} value={otp} onChange={setOtp}>
                    <InputOTPGroup className="[&>div]:bg-white/10 [&>div]:border-white/20 [&>div]:text-white">
                      <InputOTPSlot index={0} />
                      <InputOTPSlot index={1} />
                      <InputOTPSlot index={2} />
                      <InputOTPSlot index={3} />
                      <InputOTPSlot index={4} />
                      <InputOTPSlot index={5} />
                    </InputOTPGroup>
                  </InputOTP>
                </div>
              </div>

              <Button onClick={handleVerifyOtp} disabled={loading || otp.length !== 6} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Verify
              </Button>

              <p className="text-white/40 text-xs text-center mt-2">
                Don't receive code?{' '}
                {resendCountdown > 0 ? (
                  <span className="text-white/30">
                    Resend ({Math.floor(resendCountdown / 60)}:{String(resendCountdown % 60).padStart(2, '0')})
                  </span>
                ) : (
                  <button
                    onClick={handleResendOtp}
                    disabled={loading}
                    className="underline hover:text-white/70 font-medium"
                  >
                    Resend
                  </button>
                )}
              </p>

              <button
                onClick={() => {
                  setStep('email');
                  setOtp('');
                  setResendCountdown(0);
                }}
                className="flex items-center justify-center gap-1 text-sm text-white/50 hover:text-white/80 w-full mt-6"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Use a different email
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmailVerification;
