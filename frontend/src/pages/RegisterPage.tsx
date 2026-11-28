import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../hooks/useAuth';

const schema = z.object({
  name: z.string().optional(),
  email: z.string().email(),
  password: z.string().min(8),
});

type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
  const { register: registerUser, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    await registerUser(values.email, values.password, values.name);
    navigate('/');
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h1 className="text-xl font-semibold text-slate-900">Create account</h1>
        <motionField label="Name" error={errors.name?.message}>
          <input className="input" {...register('name')} />
        </motionField>
        <motionField label="Email" error={errors.email?.message}>
          <input className="input" type="email" {...register('email')} />
        </motionField>
        <motionField label="Password" error={errors.password?.message}>
          <input className="input" type="password" {...register('password')} />
        </motionField>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-md bg-slate-900 py-2 text-white disabled:opacity-60"
        >
          Register
        </button>
        <p className="text-center text-sm text-slate-600">
          <Link to="/login" className="underline">
            Back to login
          </Link>
        </p>
      </form>
    </div>
  );
}

function motionField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="text-sm text-slate-700">{label}</label>
      <div className="mt-1 [&_.input]:w-full [&_.input]:rounded-md [&_.input]:border [&_.input]:border-slate-300 [&_.input]:px-3 [&_.input]:py-2">
        {children}
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}