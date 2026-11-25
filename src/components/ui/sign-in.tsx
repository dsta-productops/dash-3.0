// @ts-nocheck
import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Button } from './button';
import { Input } from './input';

interface SignInProps {
  onSubmit: (password: string) => void;
  isLoading: boolean;
  showPasswordToggle?: boolean;
}

export const SignIn: React.FC<SignInProps> = ({ 
  onSubmit, 
  isLoading, 
  showPasswordToggle = true 
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim()) {
      onSubmit(password);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100 relative">
        <div className="absolute top-0 left-0 right-0 h-48 bg-gradient-to-b from-blue-100 via-blue-50 to-transparent opacity-40 blur-3xl -mt-20"></div>
        <div className="p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="bg-white p-4 rounded-2xl shadow-lg mb-6">
              <img src="/lovable-uploads/c0857014-3762-40ab-a87d-2a1bd4542fbf.png" alt="DASH Logo" className="h-12 w-12 rounded-lg" />
            </div>
            <div className="p-0">
              <h2 className="text-2xl font-bold text-gray-900 text-center">
                Welcome to DASH
              </h2>
              <p className="text-center text-gray-500 mt-2">
                Measure Fast. Improve Faster.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 p-0">
            <div className="flex items-center justify-center mb-6">
              <Lock className="h-6 w-6 text-gray-400 mr-2" />
              <h3 className="text-xl font-semibold text-gray-900">Authentication Required</h3>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">
                Enter Password
              </label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 h-12 rounded-lg focus-visible:ring-2 focus-visible:ring-blue-500/50 focus:border-blue-500 w-full pr-12"
                  required
                />
                {showPasswordToggle && (
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-600"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                )}
              </div>
            </div>

            <Button 
              type="submit" 
              disabled={isLoading || !password.trim()}
              className="w-full h-12 bg-gradient-to-t from-blue-600 via-blue-500 to-blue-400 hover:from-blue-700 hover:via-blue-600 hover:to-blue-500 text-white font-medium rounded-lg transition-all duration-200 shadow-sm hover:shadow-md hover:shadow-blue-100 active:scale-[0.98]"
            >
              {isLoading ? 'Authenticating...' : 'Access Dashboard'}
            </Button>
          </form>

          <div className="p-0 mt-6">
            <p className="text-sm text-center text-gray-500">
              © 2025 DASH
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};