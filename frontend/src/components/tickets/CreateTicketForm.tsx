import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api } from '../../api/client';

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
  const [toast, setToast] = useState<{ jiraUrl: string } | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const projects = useQuery({
    queryKey: ['jira', 'projects'],
    queryFn: async () => {
      const { data } = await api.get<{ key: string; name: string }[]>('/jira/projects');
      return data;
    },
    retry: false,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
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
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Create NHI finding</h2>
      {toast && (
        <p className="mt-2 text-sm text-emerald-700">
          Ticket created.{' '}
          <a href={toast.jiraUrl} target="_blank" rel="noopener noreferrer" className="underline">
            Open in Jira
          </a>
        </p>
      )}
      {apiError && <p className="mt-2 text-sm text-red-700">{apiError}</p>}
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <div>
          <label className="text-sm text-slate-700">Project</label>
          <input
            list="project-options"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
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
          {errors.projectKey && (
            <p className="text-xs text-red-600">{errors.projectKey.message}</p>
          )}
        </div>
        <div>
          <label className="text-sm text-slate-700">Title</label>
          <input
            id="ticket-title-input"
            placeholder="Stale Service Account: svc-deploy-prod"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            {...register('title')}
          />
          {errors.title && <p className="text-xs text-red-600">{errors.title.message}</p>}
        </div>
        <button
          type="button"
          onClick={() => setValue('title', '')}
          className="hidden"
          id="clear-title"
        />
        <div className="flex flex-wrap gap-2">
          {severities.map((s) => (
            <label key={s} className="inline-flex items-center gap-1 text-sm">
              <input type="radio" value={s} {...register('severity')} />
              {s.charAt(0) + s.slice(1).toLowerCase()}
            </label>
          ))}
        </div>
        <div>
          <label className="text-sm text-slate-700">Description</label>
          <textarea
            rows={4}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            {...register('description')}
          />
          {errors.description && (
            <p className="text-xs text-red-600">{errors.description.message}</p>
          )}
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-slate-900 px-4 py-2 text-white disabled:opacity-60"
        >
          {isSubmitting ? 'Creating…' : 'Create ticket'}
        </button>
      </form>
    </section>
  );
}