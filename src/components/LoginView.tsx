import { useState } from 'react';
import type { FormEvent } from 'react';
import type { UserSession } from '../types';

interface LoginViewProps {
  onLoginSuccess: (user: UserSession) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regRole, setRegRole] = useState<'Buyer (ক্রেতা)' | 'Farmer (কৃষক)'>('Buyer (ক্রেতা)');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!phone.trim() || !password.trim()) {
      setError('সব ফিল্ড পূরণ করুন!');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), password: password.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'লগইন ব্যর্থ হয়েছে।');
        return;
      }
      onLoginSuccess(data.user);
    } catch {
      setError('সার্ভারের সাথে সংযোগ করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!regName.trim() || !regPhone.trim() || !regPass.trim()) {
      setError('সব ফিল্ড সঠিকভাবে পূরণ করুন!');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          phone: regPhone.trim(),
          password: regPass.trim(),
          role: regRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।');
        return;
      }
      setSuccess('রেজিস্ট্রেশন সফল হয়েছে! এবার লগইন করুন।');
      setPhone(regPhone.trim());
      setPassword('');
      setRegName('');
      setRegPhone('');
      setRegPass('');
      setMode('login');
    } catch {
      setError('সার্ভারের সাথে সংযোগ করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoPhone: string) {
    setMode('login');
    setPhone(demoPhone);
    setPassword('1234');
    setError(null);
    setSuccess(null);
  }

  return (
    <div
      className="relative flex min-h-screen w-full items-center justify-center bg-[#e8f8f5] bg-cover bg-center p-4"
      style={{ backgroundImage: 'url(/bg.png)' }}
    >
      <div className="w-full max-w-[400px] rounded-[15px] bg-white px-10 py-10 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="text-3xl leading-tight">🌱</div>
          <h1 className="mt-1 text-2xl font-bold text-[#10b981]">AgriDirect</h1>
          <p className="mt-1 text-xs text-[#64748b]">
            {mode === 'login' ? 'Farm-to-Table Direct Sales' : 'নতুন অ্যাকাউন্ট তৈরি করুন'}
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-700">
            {success}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-3.5">
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="ফোন নম্বর"
              className="h-[42px] w-full rounded-md border border-slate-300 bg-[#f8fafc] px-3 text-sm text-[#0f172a] outline-none focus:border-[#10b981]"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="পাসওয়ার্ড"
              className="h-[42px] w-full rounded-md border border-slate-300 bg-[#f8fafc] px-3 text-sm text-[#0f172a] outline-none focus:border-[#10b981]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-[45px] w-full cursor-pointer rounded-md bg-[#10b981] text-[15px] font-bold text-white transition hover:bg-[#059669] disabled:opacity-60"
            >
              {submitting ? 'অপেক্ষা করুন...' : 'লগইন করুন'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setSuccess(null);
              }}
              className="block w-full cursor-pointer py-1.5 text-center text-[13px] font-bold text-[#3b82f6] hover:underline"
            >
              নতুন অ্যাকাউন্ট খুলুন
            </button>

            <div className="mt-4 border-t border-slate-200 pt-3">
              <p className="mb-2 text-center text-[11px] font-medium text-[#64748b]">
                Demo Accounts (Password: 1234)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('01700000001')}
                  className="cursor-pointer rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  Farmer: 01700000001
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('01700000002')}
                  className="cursor-pointer rounded-md border border-sky-200 bg-sky-50 px-2 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                >
                  Buyer: 01700000002
                </button>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3">
            <input
              type="text"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="আপনার সম্পূর্ণ নাম"
              className="h-[42px] w-full rounded-md border border-slate-300 bg-[#f8fafc] px-3 text-sm text-[#0f172a] outline-none focus:border-[#10b981]"
            />
            <input
              type="text"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="ফোন নম্বর"
              className="h-[42px] w-full rounded-md border border-slate-300 bg-[#f8fafc] px-3 text-sm text-[#0f172a] outline-none focus:border-[#10b981]"
            />
            <input
              type="password"
              value={regPass}
              onChange={(e) => setRegPass(e.target.value)}
              placeholder="নতুন পাসওয়ার্ড"
              className="h-[42px] w-full rounded-md border border-slate-300 bg-[#f8fafc] px-3 text-sm text-[#0f172a] outline-none focus:border-[#10b981]"
            />
            <select
              value={regRole}
              onChange={(e) => setRegRole(e.target.value as 'Buyer (ক্রেতা)' | 'Farmer (কৃষক)')}
              className="h-[42px] w-full rounded-md border border-slate-300 bg-[#f8fafc] px-3 text-sm text-[#0f172a] outline-none focus:border-[#10b981]"
            >
              <option value="Buyer (ক্রেতা)">Buyer (ক্রেতা)</option>
              <option value="Farmer (কৃষক)">Farmer (কৃষক)</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-[45px] w-full cursor-pointer rounded-md bg-[#f59e0b] text-[15px] font-bold text-white transition hover:bg-[#d97706] disabled:opacity-60"
            >
              {submitting ? 'অপেক্ষা করুন...' : 'রেজিস্টার করুন'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className="block w-full cursor-pointer py-1.5 text-center text-[13px] font-bold text-[#3b82f6] hover:underline"
            >
              লগইন পেজে ফিরে যান
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
