// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, Check, X, MailCheck } from 'lucide-react';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import loginHero from '../assets/login-hero.png';
import { LiquidGlass, LiquidGlassFilter } from '../components/ui/liquid-glass';
import dashLogo from '../assets/dash-logo.png';
import { supabase } from '@/integrations/supabase/client';

const GoogleIcon = () =>
<svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4" />
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853" />
    <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335" />
  </svg>;


type AuthTab = 'signin' | 'signup';

const Landing: React.FC = () => {
  const [authTab, setAuthTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [signUpSuccess, setSignUpSuccess] = useState(false);


  const { loginWithOAuth, isAuthenticated, supabaseUser, isEmailVerified, isOnboarded, isLoading: isAuthLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthLoading || !isAuthenticated) return;

    if (supabaseUser && !isEmailVerified) {
      navigate('/verify-email', { replace: true });
      return;
    }

    if (supabaseUser && !isOnboarded) {
      navigate('/onboarding', { replace: true });
      return;
    }

    navigate('/', { replace: true });
  }, [isAuthenticated, isAuthLoading, isEmailVerified, isOnboarded, navigate, supabaseUser]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast.error(error.message);
      }
    } catch (err) {
      toast.error('An unexpected error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const passwordChecks = {
    minLength: password.length >= 8,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/.test(password)
  };
  const isPasswordValid = Object.values(passwordChecks).every(Boolean);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPasswordValid) {
      toast.error('Password does not meet all requirements.');
      return;
    }
    if (password !== confirmPassword) {
      return;
    }
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin }
      });
      if (error) {
        toast.error(error.message);
      } else if (data?.user?.identities?.length === 0) {
        // Email already exists (e.g. signed up via Google)
        toast.error('An account with this email already exists. Please sign in instead.');
        setAuthTab('signin');
        setPassword('');
        setConfirmPassword('');
      } else {
        // Send confirmation email via Resend instead of relying on Supabase default
        try {
          await supabase.functions.invoke('send-signup-confirmation', {
            body: {
              email: email.trim(),
              redirectTo: window.location.origin
            }
          });
        } catch (emailErr) {
          console.error('Custom confirmation email failed, Supabase default will be used:', emailErr);
        }
        setSignUpSuccess(true);
        setPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      toast.error('An unexpected error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      toast.error('Please enter your email address first.');
      return;
    }
    try {
      const { data, error } = await supabase.functions.invoke('send-password-reset', {
        body: {
          email: email.trim(),
          redirectTo: `${window.location.origin}/reset-password`
        }
      });
      if (error) {
        toast.error('Failed to send reset email. Please try again.');
      } else {
        toast.success('Password reset email sent. Check your inbox.');
      }
    } catch {
      toast.error('An unexpected error occurred.');
    }
  };

  const handleOAuth = async (provider: 'google' | 'azure') => {
    await loginWithOAuth(provider);
  };

  const renderTabToggle = () => null;

  const renderAuthForm = () =>
  <>
      {signUpSuccess ?
    <div className="text-center space-y-4 py-4">
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-full bg-green-500/20 flex items-center justify-center">
              <MailCheck className="h-8 w-8 text-green-400" />
            </div>
          </div>
          <h3 className="text-xl font-semibold text-white">Account Created!</h3>
          <p className="text-sm text-white/70 leading-relaxed">
            A verification email has been sent to <span className="text-white font-medium">{email}</span>. Please click the link in the email to verify your account before signing in.
          </p>
          <p className="text-xs text-white/50">
            Didn't receive the email? Check your spam folder or try signing up again.
          </p>
          <Button
        type="button"
        onClick={() => {setSignUpSuccess(false);setAuthTab('signin');setEmail('');}}
        className="w-full h-12 font-medium rounded-xl bg-gray-500 text-gray-200 hover:bg-gray-600 mt-2">
        
            Back to Sign In
          </Button>
        </div> :

    <>
      {renderTabToggle()}

      {/* Email/Password Form */}
      <form onSubmit={authTab === 'signin' ? handleSignIn : handleSignUp} className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-white">Email</label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className="h-12 rounded-xl w-full border-white/30 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/40"
            required />
        
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-white">Password</label>
          <div className="relative">
            <Input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-12 rounded-xl w-full pr-12 border-white/30 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/40"
              required />
          
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {authTab === 'signup' && password.length > 0 &&
          <div className="mt-2 space-y-1">
              {[
            { key: 'minLength', label: 'At least 8 characters' },
            { key: 'hasUppercase', label: 'One uppercase letter' },
            { key: 'hasLowercase', label: 'One lowercase letter' },
            { key: 'hasNumber', label: 'One number' },
            { key: 'hasSpecial', label: 'One special character' }].
            map(({ key, label }) =>
            <div key={key} className="flex items-center gap-1.5">
                  {passwordChecks[key as keyof typeof passwordChecks] ?
              <Check className="h-3 w-3 text-green-400" /> :
              <X className="h-3 w-3 text-white/30" />}
                  <span className={`text-xs ${passwordChecks[key as keyof typeof passwordChecks] ? 'text-green-400' : 'text-white/50'}`}>{label}</span>
                </div>
            )}
            </div>
          }
        </div>

        {authTab === 'signup' &&
        <div className="space-y-2">
            <label className="text-sm font-medium text-white">Confirm Password</label>
            <div className="relative">
              <Input
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password"
              className="h-12 rounded-xl w-full pr-12 border-white/30 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/40"
              required />
          
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && password !== confirmPassword &&
          <p className="text-xs text-red-400 mt-1 flex items-center gap-1.5"><X className="h-3 w-3" /> Passwords do not match</p>
          }
          </div>
        }

        {authTab === 'signin' &&
        <button type="button" onClick={handleForgotPassword} className="text-xs text-blue-300 hover:text-blue-200 transition-colors">
            Forgot password?
          </button>
        }

        <Button
          type="submit"
          disabled={isLoading}
          className="w-full h-12 font-medium rounded-xl transition-all duration-200 active:scale-[0.98] bg-blue-600 text-white hover:bg-blue-700">
        
          {isLoading ?
          'Please wait...' :
          authTab === 'signin' ?
          'Sign In' :
          'Create Account'}
        </Button>
      </form>

      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 border-t border-white/20" />
        <span className="text-xs uppercase text-white/60">or</span>
        <div className="flex-1 border-t border-white/20" />
      </div>

      {/* Google OAuth */}
      <div className="space-y-3">
        <Button
          type="button"
          variant="outline"
          className="w-full h-12 font-medium rounded-xl gap-3 border-white/30 text-black hover:bg-gray-300 hover:text-black transition-all bg-white"
          onClick={() => handleOAuth('google')}>
        
          <GoogleIcon /> {authTab === 'signin' ? 'Sign in with Google' : 'Sign up with Google'}
        </Button>
      </div>

      {/* Sign up / Sign in toggle */}
      <p className="text-xs text-center text-white/50 mt-4">
        {authTab === 'signin' ?
        <>Don't have an account? <button type="button" onClick={() => setAuthTab('signup')} className="text-blue-300 hover:text-blue-200 underline transition-colors">Sign up now</button></> :

        <>Already have an account? <button type="button" onClick={() => setAuthTab('signin')} className="text-blue-300 hover:text-blue-200 underline transition-colors">Sign in</button></>
        }
      </p>

    </>
    }
    </>;


  return (
    <div className="h-screen flex relative bg-[#0F172A] overflow-hidden">
      <LiquidGlassFilter />
      {/* Full-screen background illustration (mobile/tablet only) */}
      <div className="absolute inset-0 bg-[hsl(222,47%,11%)] lg:hidden">
        <img src={loginHero} alt="" className="w-full h-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-[hsl(222,47%,11%)] via-transparent to-transparent" />
      </div>

      {/* Left Side — Hero Content (desktop only) */}
      <div className="hidden lg:flex lg:absolute lg:left-0 lg:top-0 lg:h-screen lg:w-3/5 flex-shrink-0 relative overflow-hidden bg-[hsl(222,47%,11%)]">
        <img src={loginHero} alt="DASH Dashboard Preview" className="absolute inset-0 w-full h-full object-cover opacity-80 translate-x-[50px]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[hsl(222,47%,11%)] via-transparent to-transparent" />
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="relative z-10 flex flex-col justify-end p-12 pb-16" style={{ marginBottom: '50px' }}>
          
          <div className="flex items-center gap-3 mb-5">
            <img src={dashLogo} alt="DASH Logo" className="h-10 w-10 rounded-lg" />
            <span className="text-white text-xl font-bold tracking-tight">DASH</span>
          </div>
          <div className="mb-3 flex flex-col gap-2">
            <h1 className="text-white text-4xl font-bold leading-tight">Measure Fast,</h1>
            <h1 className="text-white text-4xl font-bold leading-tight">Improve Faster.</h1>
          </div>
          <p className="text-blue-200/70 text-lg max-w-sm">
            Your central platform for UX metrics, testing insights, and product health tracking.
          </p>
        </motion.div>
      </div>

      {/* Right Side — Login Form */}
      <div className="w-full h-screen lg:ml-[60%] lg:w-[40%] flex-shrink-0 flex items-center justify-center relative z-10 lg:bg-[#0F172A] overflow-y-auto">
        {/* Desktop: animated wrapper */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="hidden lg:flex relative z-10 w-full h-full items-center justify-center p-6 sm:p-12 lg:p-16 overflow-hidden">
          <div className="w-full max-w-md p-8 sm:p-10">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-1">{authTab === 'signin' ? 'Sign In' : 'Create Account'}</h2>
              <p className="text-sm text-white/70">Access your UX metrics dashboard</p>
            </div>
            {renderAuthForm()}
            <div className="mt-8"><p className="text-xs text-center text-white/50">© 2026 DASH</p></div>
          </div>
        </motion.div>

        {/* Mobile/Tablet: no animation delay, glass visible immediately */}
        <div className="lg:hidden relative z-10 w-full h-full flex items-center justify-center p-6 sm:p-12 overflow-hidden">
          <LiquidGlass className="w-full max-w-md rounded-3xl">
            <div className="p-8 sm:p-10">
              <div className="flex items-center gap-3 mb-8 justify-center">
                <img src={dashLogo} alt="DASH Logo" className="h-10 w-10 rounded-lg" />
                <span className="text-white text-xl font-bold tracking-tight">DASH</span>
              </div>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white mb-1">{authTab === 'signin' ? 'Sign In' : 'Create Account'}</h2>
                <p className="text-sm text-white/70">Access your UX metrics dashboard</p>
              </div>
              {renderAuthForm()}
              <div className="mt-8"><p className="text-xs text-center text-white/50">© 2026 DASH</p></div>
            </div>
          </LiquidGlass>
        </div>
      </div>
    </div>);

};

export default Landing;