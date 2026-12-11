'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { registerRetailer } from '@/lib/shopApi';
import {
  countAddressWords,
  validateAddress,
  validateName,
  validatePhone,
} from '@/lib/validators';
import PasswordInput from '@/components/PasswordInput';

export default function ShopRegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const wordCount = countAddressWords(address);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const nameCheck = validateName(name);
    if (!nameCheck.valid) {
      setError(nameCheck.error || 'Invalid name.');
      return;
    }

    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Enter a 10-digit mobile number');
      return;
    }

    const addrCheck = validateAddress(address);
    if (!addrCheck.valid) {
      setError(addrCheck.error || 'Address must be 3 to 15 words on one line.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const result = await registerRetailer({
        name: nameCheck.value,
        phone: phoneCheck.value,
        password,
        address: addrCheck.value,
      });

      localStorage.setItem('retailer_token', result.token);
      localStorage.setItem('retailer_data', JSON.stringify(result.data));
      router.push('/shop');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-sm w-full max-w-sm border border-slate-100">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#E6F1FB] text-[#185FA5] mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 2a4 4 0 00-4 4v1H5a1 1 0 00-.994.89l-1 9A1 1 0 004 18h12a1 1 0 00.994-1.11l-1-9A1 1 0 0015 7h-1V6a4 4 0 00-4-4zm2 5V6a2 2 0 10-4 0v1h4zm-6 3a1 1 0 112 0 1 1 0 01-2 0zm7-1a1 1 0 100 2 1 1 0 000-2z" clipRule="evenodd" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Retailer Registration</h1>
          <p className="text-sm text-slate-500 mt-2">Create your VoiceB2B Shop account</p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-50 text-red-600 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Shop / Retailer Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#185FA5] focus:border-transparent text-slate-900 placeholder:text-slate-400"
              placeholder="Enter your name"
              required
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Phone Number
            </label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#185FA5] focus:border-transparent text-slate-900 placeholder:text-slate-400"
              placeholder="10-digit mobile number"
              required
              disabled={loading}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-slate-700">
                Address
              </label>
              <span className="text-xs text-slate-400 tabular-nums">
                {wordCount} / 15 words
              </span>
            </div>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#185FA5] focus:border-transparent text-slate-900 placeholder:text-slate-400"
              placeholder="Shop 12, Main Market, Sector 4"
              required
              disabled={loading}
            />
            <p className="text-xs text-slate-400 mt-1">3 to 15 words, one line</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Password
            </label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#185FA5] focus:border-transparent text-slate-900 placeholder:text-slate-400"
              placeholder="Create a password"
              autoComplete="new-password"
              required
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Confirm Password
            </label>
            <PasswordInput
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#185FA5] focus:border-transparent text-slate-900 placeholder:text-slate-400"
              placeholder="Re-enter your password"
              autoComplete="new-password"
              required
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-[#185FA5] text-white rounded-lg font-medium min-h-[44px] hover:bg-[#134B82] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#185FA5] disabled:opacity-70 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Creating account...' : 'Register'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 mt-6">
          Already registered?{' '}
          <Link href="/shop/login" className="text-[#185FA5] font-medium hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
