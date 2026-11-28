import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../hooks/useAuth';
import { isAxiosError } from 'axios';
import { AuthShell } from '../components/ui/AuthShell';
import { FormField } from '../components/ui/FormField';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [banner, setBanner] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    try {
      await login(values.email, values.password);
      navigate('/');
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 401) {
        setBanner('Invalid email or password');
      } else {
        setBanner('Something went wrong. Please try again.');
      }
    }
  });

  return (
    <AuthShell
      informative
      title="Sign in"
      subtitle="Access your NHI command surface"
      footer={
        <p className="text-center text-sm text-[var(--color-muted)]">
          No account?{' '}
          <Link to="/register" className="link-accent font-medium">
            Register
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {banner && (
          <div className="alert-error" role="alert">
            {banner}
          </div>
        )}
        <FormField label="Email" error={errors.email?.message}>
          <input type="email" autoComplete="email" className="field-input" {...register('email')} />
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          <input
            type="password"
            autoComplete="current-password"
            className="field-input"
            {...register('password')}
          />
        </FormField>
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}