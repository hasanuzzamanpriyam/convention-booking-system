import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, User, Mail, Lock, Phone, MapPin, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@hooks/useAuth';
import { HallSyncLogo } from '@components/HallSyncLogo';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const registerSchema = z.object({
  organizationName: z.string().min(2, 'Convention center name is required'),
  organizationPhone: z.string().optional(),
  organizationAddress: z.string().optional(),
  name: z.string().min(2, 'Owner name is required'),
  email: z.string().email('Valid email is required'),
  password: passwordSchema,
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { register: registerOrg } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setIsSubmitting(true);
    try {
      await registerOrg(values);
      toast.success('Organization registered successfully!');
      navigate('/');
    } catch (err: any) {
      toast.error(err?.message || 'Registration failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/40 to-amber-50/30 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <HallSyncLogo showTagline size="md" />
          <p className="text-sm text-slate-500 mt-2">Create your convention center & owner account</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#122B4C] mb-1">Convention Center Name *</label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                {...register('organizationName')}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                placeholder="e.g., Royal Bengal Convention Center"
              />
            </div>
            {errors.organizationName && (
              <p className="text-xs text-red-600 mt-1">{errors.organizationName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#122B4C] mb-1">Phone</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  {...register('organizationPhone')}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                  placeholder="+880 17..."
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#122B4C] mb-1">Address</label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  {...register('organizationAddress')}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                  placeholder="Dhaka, Bangladesh"
                />
              </div>
            </div>
          </div>

          <hr className="border-slate-200 my-2" />

          <div>
            <label className="block text-sm font-medium text-[#122B4C] mb-1">Owner Full Name *</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                {...register('name')}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                placeholder="Your full name"
              />
            </div>
            {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#122B4C] mb-1">Email Address *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                {...register('email')}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                placeholder="owner@example.com"
              />
            </div>
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#122B4C] mb-1">Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                {...register('password')}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009D85] text-sm"
                placeholder="Min 8 chars, letter & number"
              />
            </div>
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#122B4C] hover:bg-[#0d2038] disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 transition shadow-sm"
          >
            {isSubmitting ? 'Creating Organization...' : 'Create Organization & Sign In'}
            <ArrowRight className="w-4 h-4 text-[#F3A712]" />
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="text-[#009D85] hover:text-[#007d6a] font-semibold">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
