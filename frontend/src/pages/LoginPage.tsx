import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Mail,
  Lock,
  ArrowRight,
  CalendarSearch,
  CheckCircle2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@hooks/useAuth';
import { HallSyncLogo } from '@components/HallSyncLogo';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'owner@royalbengal.com',
      password: 'password123',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setIsSubmitting(true);
    try {
      await login(values.email, values.password);
      toast.success('Welcome back to HallSync!');
      navigate('/');
    } catch (err: any) {
      toast.error(err?.message || 'Invalid email or password');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-6xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-2 min-h-[640px]">
        {/* LEFT SIDE: Partner / Staff Login */}
        <div className="p-8 sm:p-12 flex flex-col justify-between bg-white">
          <div>
            <div className="mb-8">
              <HallSyncLogo size="md" showTagline />
            </div>

            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-[#122B4C]">Partner & Staff Login</h1>
              <p className="text-sm text-slate-500 mt-1">
                Sign in to manage bookings, halls, payments, and receipts.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#122B4C] mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    {...register('email')}
                    className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                    placeholder="owner@conventioncenter.com"
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#122B4C] mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    {...register('password')}
                    className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                    placeholder="Min 8 chars, letter & number"
                  />
                </div>
                {errors.password && (
                  <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#122B4C] hover:bg-[#0d2038] disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition shadow-sm"
              >
                {isSubmitting ? 'Signing in...' : 'Sign In to Dashboard'}
                <ArrowRight className="w-4 h-4 text-[#F3A712]" />
              </button>
            </form>

            <div className="mt-5 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-0.5">
              <p className="font-semibold text-[#122B4C] mb-1">Demo Accounts (Password: password123):</p>
              <p>
                Owner: <span className="font-mono text-slate-800">owner@royalbengal.com</span>
              </p>
              <p>
                Manager: <span className="font-mono text-slate-800">manager@royalbengal.com</span>
              </p>
              <p>
                Super Admin: <span className="font-mono text-slate-800">superadmin@hallsync.com</span>
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            Own a Convention Center?{' '}
            <Link to="/register" className="text-[#009D85] hover:text-[#007d6a] font-semibold">
              Register Organization
            </Link>
          </p>
        </div>

        {/* RIGHT SIDE: Public Booking Showcase with Image */}
        <div className="relative bg-[#122B4C] text-white flex flex-col justify-center items-center text-center overflow-hidden min-h-[420px]">
          <img
            src="/venue-hero.jpg"
            alt="Luxury Convention Center Ballroom"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#122B4C]/90 via-[#122B4C]/70 to-[#122B4C]/55" />

          <div className="relative z-10 p-8 sm:p-10 space-y-5 max-w-md flex flex-col items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
                Planning a Wedding, Gala, or Corporate Event?
              </h2>
              <p className="text-slate-200 text-sm sm:text-base mt-3 leading-relaxed">
                Explore verified convention centers, check live Day & Night shift availability, and submit an instant HOLD booking request online.
              </p>
            </div>

            <div className="space-y-2 text-sm text-slate-100 text-left">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#009D85] shrink-0" />
                <span>Real-time Day & Night hall availability calendar</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#009D85] shrink-0" />
                <span>Instant booking reference code & SMS/Email updates</span>
              </div>
            </div>

            <div className="pt-2">
              <Link
                to="/venues"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#009D85] hover:bg-[#00826e] text-white font-bold text-sm sm:text-base shadow-lg transition"
              >
                <CalendarSearch className="w-5 h-5" />
                Browse Venues & Book Now
                <ArrowRight className="w-4 h-4 text-[#F3A712]" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
