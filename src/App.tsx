import React, { useEffect, useState } from 'react';
import {
  Clock,
  Sparkles,
  Moon,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  Loader2
} from 'lucide-react';
import { BDMSLogo } from './components/BDMSLogo';
import { Dashboard } from './components/Dashboard';
import bgHospital from './assets/bg-hospital.png';
import { api, ApiError, onUnauthorized } from './api/client';
import { AuthContext } from './api/auth';
import type { User } from './api/types';

export default function App() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    onUnauthorized(() => setUser(null));
    api
      .get<User>('/api/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setCheckingSession(false));
    return () => onUnauthorized(null);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setLoginError(null);
    try {
      const result = await api.post<{ user: User }>('/api/auth/login', {
        username,
        password,
        remember_me: rememberMe
      });
      setPassword('');
      setUser(result.user);
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
    } finally {
      setUser(null);
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#08192E] text-white">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (user) {
    return (
      <AuthContext.Provider value={{ user, logout: handleLogout }}>
        <Dashboard onLogout={handleLogout} />
      </AuthContext.Provider>
    );
  }

  return (
    /* Main Layout Container: Full Screen Auto Flex Layout */
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#08192E] font-sans antialiased text-slate-800 selection:bg-blue-600 selection:text-white">
      {/* ========================================================================= */}
      {/* LEFT PANEL: 60% width on desktop screens. */}
      {/* ========================================================================= */}
      <div
        className="relative hidden lg:flex w-full lg:w-3/5 shrink-0 min-h-screen text-white p-6 sm:p-10 lg:p-14 xl:p-16 flex-col justify-between overflow-hidden bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(6, 20, 39, 0.35) 0%, rgba(6, 20, 39, 0.55) 100%), url(${bgHospital})`
        }}
      >
        {/* Top Header: BDMS Logo */}
        <div className="relative z-20 flex items-center justify-between">
          <BDMSLogo />
        </div>

        {/* Center Content Box: Auto-Centered Vertical Layout */}
        <div className="relative z-20 my-auto py-8 sm:py-12 w-full max-w-xl mx-auto lg:mx-0 flex flex-col justify-center space-y-8">
          {/* Title & Subtitle Stack */}
          <div className="space-y-3">
            <h1
              className="text-[32px] sm:text-[48px] font-[600] text-white tracking-[-0.96px] leading-tight sm:leading-[48px] align-middle mb-4"
              style={{ fontFamily: "'Noto Sans', 'Noto Sans Thai', sans-serif" }}
            >
              PediVeinCare AI
            </h1>
            <p
              className="text-[18px] font-[500] text-[#99ABDD] tracking-[0px] leading-[29.25px] align-middle"
              style={{ fontFamily: "'Noto Sans', 'Noto Sans Thai', sans-serif" }}
            >
              ระบบติดตาม IV Site สำหรับผู้ป่วยเด็กตลอด 96 ชั่วโมง ตรวจทุก 2 ชั่วโมง
            </p>
          </div>

          {/* Feature List: Main Text 18px, Secondary Text 16px */}
          <div className="flex flex-col space-y-5">
            {/* Feature 1: Clock */}
            <div className="flex items-center gap-4 group">
              <div className="w-12 h-12 rounded-xl bg-[#0F2A4A]/80 border border-white/10 flex items-center justify-center text-white shrink-0 shadow-sm backdrop-blur-md group-hover:scale-105 transition-transform">
                <Clock className="w-6 h-6 text-slate-200" />
              </div>
              <div className="flex flex-col justify-center">
                <h3 className="text-[18px] font-bold text-white leading-snug">กำหนดตรวจ 7 วัน</h3>
                <p className="text-[16px] text-slate-300/80">ไม่รวมภาพอ้างอิงเริ่มต้น (Baseline)</p>
              </div>
            </div>

            {/* Feature 2: AI Analysis */}
            <div className="flex items-center gap-4 group">
              <div className="w-12 h-12 rounded-xl bg-[#0F2A4A]/80 border border-white/10 flex items-center justify-center text-white shrink-0 shadow-sm backdrop-blur-md group-hover:scale-105 transition-transform">
                <Sparkles className="w-6 h-6 text-slate-200" />
              </div>
              <div className="flex flex-col justify-center">
                <h3 className="text-[18px] font-bold text-white leading-snug">การวิเคราะห์ภาพด้วย AI</h3>
                <p className="text-[16px] text-slate-300/80">แยก Infiltration เเละ Phlebitis</p>
              </div>
            </div>

            {/* Feature 3: Moon */}
            <div className="flex items-center gap-4 group">
              <div className="w-12 h-12 rounded-xl bg-[#0F2A4A]/80 border border-white/10 flex items-center justify-center text-white shrink-0 shadow-sm backdrop-blur-md group-hover:scale-105 transition-transform">
                <Moon className="w-6 h-6 text-slate-200" />
              </div>
              <div className="flex flex-col justify-center">
                <h3 className="text-[18px] font-bold text-white leading-snug">ข้ามรอบเมื่อมีเหตุ</h3>
                <p className="text-[16px] text-slate-300/80">ไม่เปลี่ยนกำหนดรอบถัดไป</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer: Main Text 18px, Secondary Text 14px */}
        <div className="relative z-20 flex items-center gap-3 pt-4 border-t border-white/10">
          <div className="w-8 h-8 rounded-lg border border-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm">
            <Lock className="w-4 h-4 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-white text-[14px] leading-tight">BDMS Medical Information System</span>
            <span className="text-slate-300/80 text-[12px]">Secure Access Platform</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RIGHT PANEL: Keep the login form readable at narrower desktop widths. */}
      {/* ========================================================================= */}
      <div
        className="login-panel relative w-full lg:w-2/5 min-w-0 min-h-dvh flex flex-col justify-start lg:justify-center items-center px-5 py-6 sm:px-8 sm:py-8 lg:p-6"
        style={{ '--login-background': `url(${bgHospital})` } as React.CSSProperties}
      >
        <div className="w-full shrink-0 lg:hidden">
          <BDMSLogo />
        </div>
        <div className="login-content w-full flex-1 flex flex-col items-center justify-center py-8 sm:py-10 lg:flex-none lg:py-0">
        <div className="w-full max-w-[440px] mb-5 sm:mb-6 lg:hidden">
          <div className="space-y-2">
            <h1 className="text-[28px] sm:text-[36px] font-[600] text-white tracking-tight leading-tight">PediVeinCare AI</h1>
            <p className="text-[12px] sm:text-[14px] font-medium text-[#99ABDD] leading-relaxed">ระบบติดตาม IV Site สำหรับผู้ป่วยเด็กตลอด 96 ชั่วโมง ตรวจทุก 2 ชั่วโมง</p>
          </div>
        </div>
        {/* Login Card */}
        <div className="w-full max-w-[440px] bg-white rounded-3xl shadow-[0_24px_70px_rgba(0,0,0,0.2)] lg:shadow-[0_20px_50px_rgba(0,0,0,0.06)] border border-white/80 p-6 sm:p-8 flex flex-col">
          {/* Standard Login Form Layout */}
          <div className="flex flex-col space-y-6">
            {/* Card Header Stack */}
            <div className="space-y-1">
              <span className="text-[#1D61E7] text-[12px] font-bold tracking-wide block">
                เข้าสู่ระบบสำหรับบุคลากร
              </span>
              <h2 className="text-[24px] sm:text-[28px] leading-tight font-extrabold text-[#0F172A] tracking-tight">
                เข้าสู่ระบบ
              </h2>
              <p className="text-slate-500 text-[13px] leading-relaxed pt-1">
                ใช้บัญชีโรงพยาบาลสำหรับแผนกเด็ก
              </p>
            </div>

            {/* Input Form Stack: Label & Input 18px */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Field 1 */}
              <div className="space-y-2">
                <label className="block text-[14px] font-semibold text-slate-700">
                  อีเมลหรือรหัสพนักงาน
                </label>
                <input
                  type="text"
                  autoComplete="username"
                  aria-label="อีเมลหรือรหัสพนักงาน"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ระบุอีเมลหรือรหัสพนักงาน"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-[16px] placeholder:text-slate-400 placeholder:text-[14px] focus:outline-none focus:border-[#1D61E7] focus:ring-2 focus:ring-[#1D61E7]/20 transition-all"
                />
              </div>

              {/* Field 2 */}
              <div className="space-y-2">
                <label className="block text-[14px] font-semibold text-slate-700">
                  รหัสผ่าน
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    aria-label="รหัสผ่าน"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="ระบุรหัสผ่าน"
                    className="w-full pl-4 pr-11 py-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-[16px] placeholder:text-slate-400 placeholder:text-[14px] focus:outline-none focus:border-[#1D61E7] focus:ring-2 focus:ring-[#1D61E7]/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    className="absolute right-3.5 text-slate-400 hover:text-slate-600 focus:outline-none p-1"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Options Row: 18px / 16px */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[12px]">
                <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#1D61E7] focus:ring-[#1D61E7] cursor-pointer"
                  />
                  <span className="text-[12px] sm:text-[13px]">จดจำการเข้าสู่ระบบ</span>
                </label>

                <a
                  href="#forgot-password"
                  onClick={(e) => {
                    e.preventDefault();
                    alert('กรุณาติดต่อแผนก IT Helpdesk ของโรงพยาบาลเพื่อรีเซ็ตรหัสผ่าน');
                  }}
                  className="text-[#1D61E7] font-semibold text-[12px] sm:text-[13px] hover:underline"
                >
                  ลืมรหัสผ่าน?
                </a>
              </div>

              {loginError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[14px] font-medium text-red-700">
                  {loginError}
                </div>
              )}

              {/* Primary Button: 18px */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 py-3.5 px-6 rounded-xl bg-[#155BE5] hover:bg-[#124EC6] active:bg-[#0F42A9] text-white font-bold text-[14px] shadow-md shadow-[#155BE5]/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <LogIn className="w-5 h-5" />
                    <span>เข้าสู่ระบบ</span>
                  </>
                )}
              </button>
            </form>

            {/* Card Footer: 14px */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] leading-relaxed text-center text-slate-400 font-medium">
              <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span>Protected by BDMS IT Security Operations Team</span>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

