import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { PenLine } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { api } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import { FormField } from '../ui/FormField';

const severities = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;

const schema = z.object({
  projectKey: z.string().min(1, 'Project is required'),
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Description is required'),
  severity: z.enum(severities),
});

export type CreateTicketFormValues = z.infer<typeof schema>;

type Props = {
  projectKey: string;
  onProjectKeyChange: (key: string) => void;
};

export function CreateTicketForm({ projectKey, onProjectKeyChange }: Props) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [toast, setToast] = useState<{ jiraUrl: string } | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const jiraReady = user?.hasJiraIntegration;

  const projects = useQuery({
    queryKey: ['jira', 'projects'],
    queryFn: async () => {
      const { data } = await api.get<{ key: string; name: string }[]>('/jira/projects');
      return data;
    },
    enabled: jiraReady,
    retry: false,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateTicketFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      projectKey: projectKey || '',
      severity: 'MEDIUM',
      title: '',
      description: '',
    },
  });

  useEffect(() => {
    setValue('projectKey', projectKey);
  }, [projectKey, setValue]);

  const selectedSeverity = watch('severity');

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null);
    onProjectKeyChange(values.projectKey);
    try {
      const { data } = await api.post<{ jiraUrl: string }>('/tickets', values);
      setToast({ jiraUrl: data.jiraUrl });
      reset({ ...values, title: '', description: '' });
      await queryClient.invalidateQueries({ queryKey: ['tickets'] });
    } catch (e) {
      setApiError(
        isAxiosError(e)
          ? ((e.response?.data as { message?: string })?.message ?? 'Failed to create ticket')
          : 'Failed to create ticket',
      );
    }
  });

  return (
    <section className="glass-panel flex h-full flex-col p-6 lg:min-h-[28rem]">
      <div className="flex items-start gap-3 border-b border-white/8 pb-5">
        <div className="rounded-xl border border-violet-400/25 bg-violet-400/10 p-2.5">
          <PenLine className="h-5 w-5 text-violet-200" strokeWidth={2} />
        </div>
        <div>
          <p className="label-text">New finding</p>
          <h2 className="display-title mt-0.5 text-xl font-semibold text-white">
            Create NHI finding
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Maps severity to Jira priority and labels on create.
          </p>
        </div>
      </div>

      {!jiraReady && (
        <p className="alert-stale mt-4 text-sm">
          Connect Jira first.{' '}
          <Link to="/integrations" className="link-accent font-medium">
            Go to Integrations
          </Link>
        </p>
      )}

      {toast && (
        <p className="alert-success mt-4">
          Ticket created.{' '}
          <a href={toast.jiraUrl} target="_blank" rel="noopener noreferrer" className="link-accent">
            Open in Jira
          </a>
        </p>
      )}
      {apiError && <p className="alert-error mt-4">{apiError}</p>}

      <form onSubmit={onSubmit} className="mt-5 flex flex-1 flex-col gap-5">
        <FormField
          label="Project"
          hint="Key from Jira"
          error={errors.projectKey?.message}
        >
          <input
            list="project-options"
            className="field-input"
            disabled={!jiraReady}
            {...register('projectKey')}
            onChange={(e) => {
              register('projectKey').onChange(e);
              onProjectKeyChange(e.target.value);
            }}
          />
          <datalist id="project-options">
            {projects.data?.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name}
              </option>
            ))}
          </datalist>
        </FormField>

        <FormField label="Title" error={errors.title?.message}>
          <input
            id="ticket-title-input"
            className="field-input"
            placeholder="Stale Service Account: svc-deploy-prod"
            disabled={!jiraReady}
            {...register('title')}
          />
        </FormField>
        <button
          type="button"
          onClick={() => setValue('title', '')}
          className="hidden"
          id="clear-title"
        />

        <SeverityPicker value={selectedSeverity} register={register} disabled={!jiraReady} />

        <FormField label="Description" error={errors.description?.message}>
          <textarea
            rows={5}
            className="field-input min-h-[7.5rem] resize-y"
            placeholder="What was observed, blast radius, and recommended remediation…"
            disabled={!jiraReady}
            {...register('description')}
          />
        </FormField>

        <div className="mt-auto border-t border-white/8 pt-5">
          <button
            type="submit"
            disabled={isSubmitting || !jiraReady}
            className="btn-primary w-full"
          >
            {isSubmitting ? 'Creating…' : 'Create ticket'}
          </button>
        </div>
      </form>
    </section>
  );
}

function SeverityPicker({
  value,
  register,
  disabled,
}: {
  value: (typeof severities)[number];
  register: ReturnType<typeof useForm<CreateTicketFormValues>>['register'];
  disabled?: boolean;
}) {
  const tone: Record<(typeof severities)[number], string> = {
    CRITICAL:
      'has-[:checked]:border-red-400/50 has-[:checked]:bg-red-500/15 has-[:checked]:text-red-100',
    HIGH: 'has-[:checked]:border-amber-400/50 has-[:checked]:bg-amber-500/15 has-[:checked]:text-amber-100',
    MEDIUM:
      'has-[:checked]:border-white/30 has-[:checked]:bg-white/10 has-[:checked]:text-white',
    LOW: 'has-[:checked]:border-sky-400/50 has-[:checked]:bg-sky-500/15 has-[:checked]:text-sky-100',
  };

  return (
    <div>
      <span className="label-text">Severity</span>
      <div
        className={`mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4 ${disabled ? 'pointer-events-none opacity-50' : ''}`}
        role="radiogroup"
        aria-label="Severity"
      >
        {severities.map((s) => {
          const active = value === s;
          return (
            <label
              key={s}
              className={`flex cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2.5 text-center text-xs font-semibold text-[var(--color-muted)] transition hover:border-white/20 ${tone[s]}`}
            >
              <input
                type="radio"
                value={s}
                className="sr-only"
                disabled={disabled}
                {...register('severity')}
              />
              <span className={active ? '' : ''}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}