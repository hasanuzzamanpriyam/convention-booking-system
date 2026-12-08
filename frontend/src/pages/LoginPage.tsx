import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Lock, ArrowRight } from 'lucide-react';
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/40 to-amber-50/30 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
        <div className="flex flex-col items-center text-center mb-7">
          <img
            src="/hallsync-logo.jpg"
            alt="HallSync — Convention Center Booking Software"
            className="h-24 object-contain mb-2"
          />
          <div className="sr-only">
            <HallSyncLogo showTagline />
          </div>
          <p className="text-sm text-slate-500 mt-1">Sign in to manage your convention halls</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#122B4C] mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                {...register('email')}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                placeholder="owner@conventioncenter.com"
              />
            </div>
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#122B4C] mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                {...register('password')}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                placeholder="••••••••"
              />
            </div>
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#122B4C] hover:bg-[#0d2038] disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 transition shadow-sm"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
            <ArrowRight className="w-4 h-4 text-[#F3A712]" />
          </button>
        </form>

        <div className="mt-5 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600">
          <p className="font-semibold text-[#122B4C] mb-1">Demo Credentials (Seeded):</p>
          <p>
            Owner: <span className="font-mono">owner@royalbengal.com</span> /{' '}
            <span className="font-mono">password123</span>
          </p>
          <p>
            Manager: <span className="font-mono">manager@royalbengal.com</span> /{' '}
            <span className="font-mono">password123</span>
          </p>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          New Convention Center?{' '}
          <Link to="/register" className="text-[#009D85] hover:text-[#007d6a] font-semibold">
            Register Organization
          </Link>
        </p>
      </div>
    </div>
  );
}
