import React from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { postJson } from '../../lib/api';
import { useToast } from '../../components/common/ToastContext';
import { useSchemasList } from '../schemas/api';

export interface UseTopicActionsOptions {
  invalidateKeys?: Array<readonly unknown[]>;
}

export const useTopicActions = (options?: UseTopicActionsOptions) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const schemasQuery = useSchemasList();
  const subjects = schemasQuery.data?.subjects || [];

  const [openCreate, setOpenCreate] = React.useState(false);
  const [openUnload, setOpenUnload] = React.useState<{ open: boolean; topic: string } | null>(null);
  const [openDelete, setOpenDelete] = React.useState<{ open: boolean; topic: string } | null>(null);

  type TopicForm = {
    topic: string;
    namespace: string;
    partitions: string;
    schema_subject: string;
    intent: string;
    dispatch_strategy: 'non_reliable' | 'reliable';
    _tmpUnloadNs: string;
    _tmpDeleteNs: string;
  };

  const [form, setForm] = React.useState<TopicForm>({
    topic: '',
    namespace: '',
    partitions: '',
    schema_subject: '',
    intent: '',
    dispatch_strategy: 'non_reliable',
    _tmpUnloadNs: '',
    _tmpDeleteNs: '',
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['topicsList'] });
    await queryClient.invalidateQueries({ queryKey: ['clusterPage'] });
    for (const k of options?.invalidateKeys || []) {
      await queryClient.invalidateQueries({ queryKey: k });
    }
  };

  const CreateDialog = (
    <Dialog open={openCreate} onClose={() => setOpenCreate(false)} maxWidth="sm" fullWidth>
      <DialogTitle>Create Topic</DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          <TextField
            label="Topic"
            value={form.topic}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setForm((s) => ({ ...s, topic: e.target.value }))
            }
            helperText="Use '/namespace/topic' or provide Namespace below"
            fullWidth
          />
          <TextField
            label="Namespace (optional)"
            value={form.namespace}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setForm((s) => ({ ...s, namespace: e.target.value }))
            }
            fullWidth
          />
          <TextField
            label="Partitions (optional)"
            type="number"
            slotProps={{ htmlInput: { min: 0 } }}
            value={form.partitions}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setForm((s) => ({ ...s, partitions: e.target.value }))
            }
            fullWidth
          />
          <TextField
            select
            label="Dispatch Strategy"
            value={form.dispatch_strategy}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setForm((s) => ({
                ...s,
                dispatch_strategy: e.target.value as TopicForm['dispatch_strategy'],
              }))
            }
            fullWidth
          >
            <MenuItem value="non_reliable">non_reliable</MenuItem>
            <MenuItem value="reliable">reliable</MenuItem>
          </TextField>
          <TextField
            select
            label="Schema Subject (optional)"
            value={form.schema_subject}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setForm((s) => ({ ...s, schema_subject: e.target.value }))
            }
            helperText="Attach an existing Schema Registry subject, or leave unstructured"
            fullWidth
          >
            <MenuItem value="">None (unstructured)</MenuItem>
            {subjects.map((sub) => (
              <MenuItem key={sub.subject} value={sub.subject}>
                {sub.subject} ({sub.schema_type} · v{sub.latest_version})
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Stream Intent (optional)"
            value={form.intent}
            placeholder="e.g. agent_event_mesh"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setForm((s) => ({ ...s, intent: e.target.value }))
            }
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={() => setOpenCreate(false)}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={async () => {
            try {
              const body: {
                action: 'create';
                topic: string;
                namespace?: string;
                partitions?: number;
                schema_subject?: string;
                intent?: string;
                dispatch_strategy: TopicForm['dispatch_strategy'];
              } = {
                action: 'create',
                topic: form.topic,
                dispatch_strategy: form.dispatch_strategy,
              };
              if (form.namespace.trim()) body.namespace = form.namespace.trim();
              if (form.partitions) body.partitions = Number(form.partitions);
              if (form.schema_subject.trim()) body.schema_subject = form.schema_subject.trim();
              if (form.intent.trim()) body.intent = form.intent.trim();
              const resp = await postJson<{ success: boolean; message: string }>(
                '/ui/v1/topics/actions',
                body
              );
              showToast(resp.message || 'Topic created', 'success');
              setOpenCreate(false);
              setForm((s) => ({ ...s, topic: '', partitions: '', schema_subject: '', intent: '' }));
              await invalidate();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to create topic';
              showToast(msg, 'error');
            }
          }}
        >
          Create
        </Button>
      </DialogActions>
    </Dialog>
  );

  const UnloadDialog = (
    <Dialog open={!!openUnload?.open} onClose={() => setOpenUnload(null)} maxWidth="xs" fullWidth>
      <DialogTitle>Move Topic</DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          <Typography>Are you sure you want to move this topic to another broker?</Typography>
          <TextField
            label="Topic"
            value={openUnload?.topic || ''}
            slotProps={{ input: { readOnly: true } }}
            fullWidth
          />
          {!String(openUnload?.topic || '').startsWith('/') && (
            <TextField
              label="Namespace"
              value={form._tmpUnloadNs || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setForm((s) => ({ ...s, _tmpUnloadNs: e.target.value }))
              }
              fullWidth
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={() => setOpenUnload(null)}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="warning"
          onClick={async () => {
            try {
              const needsNs = !String(openUnload?.topic || '').startsWith('/');
              const body: { action: 'unload'; topic?: string; namespace?: string } = {
                action: 'unload',
                topic: openUnload?.topic,
              };
              if (needsNs && form._tmpUnloadNs) body.namespace = form._tmpUnloadNs;
              const resp = await postJson<{ success: boolean; message: string }>(
                '/ui/v1/topics/actions',
                body
              );
              showToast(resp.message || 'Topic moved', 'success');
              setOpenUnload(null);
              await invalidate();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to move topic';
              showToast(msg, 'error');
            }
          }}
        >
          Move
        </Button>
      </DialogActions>
    </Dialog>
  );

  const DeleteDialog = (
    <Dialog open={!!openDelete?.open} onClose={() => setOpenDelete(null)} maxWidth="xs" fullWidth>
      <DialogTitle>Delete Topic</DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          <Typography>Are you sure you want to permanently delete this topic?</Typography>
          <TextField
            label="Topic"
            value={openDelete?.topic || ''}
            slotProps={{ input: { readOnly: true } }}
            fullWidth
          />
          {!String(openDelete?.topic || '').startsWith('/') && (
            <TextField
              label="Namespace"
              value={form._tmpDeleteNs || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setForm((s) => ({ ...s, _tmpDeleteNs: e.target.value }))
              }
              fullWidth
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={() => setOpenDelete(null)}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={async () => {
            try {
              const needsNs = !String(openDelete?.topic || '').startsWith('/');
              const body: { action: 'delete'; topic?: string; namespace?: string } = {
                action: 'delete',
                topic: openDelete?.topic,
              };
              if (needsNs && form._tmpDeleteNs) body.namespace = form._tmpDeleteNs;
              const resp = await postJson<{ success: boolean; message: string }>(
                '/ui/v1/topics/actions',
                body
              );
              showToast(resp.message || 'Topic deleted', 'success');
              setOpenDelete(null);
              await invalidate();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to delete topic';
              showToast(msg, 'error');
            }
          }}
        >
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );

  const Dialogs = (
    <>
      {CreateDialog}
      {UnloadDialog}
      {DeleteDialog}
    </>
  );

  return {
    openCreateDialog: () => setOpenCreate(true),
    openUnloadDialog: (topic: string) => setOpenUnload({ open: true, topic }),
    openDeleteDialog: (topic: string) => setOpenDelete({ open: true, topic }),
    Dialogs,
  } as const;
};
