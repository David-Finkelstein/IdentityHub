import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../hooks/useAuth';
import { AuthShell } from '../components/ui/AuthShell';
import { FormField } from '../components/ui/FormField';
import {
  PASSWORD_STRENGTH_HINT,
  strongPasswordSchema,
} from '../lib/password-policy';

const schema = z
  .object({
    name: z.string().optional(),
    email: z.string().email(),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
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
    <AuthShell
      title="Create account"
      subtitle="Start routing NHI findings to Jira"
      footer={
        <p className="text-center text-sm text-[var(--color-muted)]">
          <Link to="/login" className="link-accent font-medium">
            Back to login
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <FormField label="Name" error={errors.name?.message}>
          <input autoComplete="name" className="field-input" {...register('name')} />
        </FormField>
        <FormField label="Email" error={errors.email?.message}>
          <input type="email" autoComplete="email" className="field-input" {...register('email')} />
        </FormField>
        <FormField label="Password" hint={PASSWORD_STRENGTH_HINT} error={errors.password?.message}>
          <input
            type="password"
            autoComplete="new-password"
            className="field-input"
            {...register('password')}
          />
        </FormField>
        <FormField label="Confirm password" error={errors.confirmPassword?.message}>
          <input
            type="password"
            autoComplete="new-password"
            className="field-input"
            {...register('confirmPassword')}
          />
        </FormField>
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          {isSubmitting ? 'Creating…' : 'Register'}
        </button>
      </form>
    </AuthShell>
  );
}