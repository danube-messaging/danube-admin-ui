import React from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutlineOutlined';
import AddIcon from '@mui/icons-material/AddOutlined';
import { useQueryClient } from '@tanstack/react-query';
import { postJson } from '../../lib/api';
import { useRefresh } from '../../app/RefreshContext';
import { useToast } from '../../components/common/ToastContext';
import { useSchemasList } from '../schemas/api';
import { useNamespaces } from '../namespaces/api';
import { formatShortId } from '../../components/common/format';

export interface UseTopicActionsOptions {
  invalidateKeys?: Array<readonly unknown[]>;
  activeBrokerCount?: number;
  onDeleted?: () => void;
}

export const useTopicActions = (options?: UseTopicActionsOptions) => {
  const queryClient = useQueryClient();
  const { boostPolling } = useRefresh();
  const { showToast } = useToast();
  const schemasQuery = useSchemasList();
  const namespacesQuery = useNamespaces();

  const subjects = schemasQuery.data?.subjects || [];
  const namespaceOptions = React.useMemo(() => {
    const names = new Set<string>(['default']);
    for (const ns of namespacesQuery.data?.namespaces || []) {
      if (ns.name) names.add(ns.name);
    }
    return Array.from(names).sort();
  }, [namespacesQuery.data]);

  const [openCreate, setOpenCreate] = React.useState(false);
  const [openUnload, setOpenUnload] = React.useState<{
    open: boolean;
    topic: string;
    currentBrokerId?: string;
  } | null>(null);
  const [openDelete, setOpenDelete] = React.useState<{ open: boolean; topic: string } | null>(null);

  const [showAdvancedCreate, setShowAdvancedCreate] = React.useState(false);
  const [isCreating, setIsCreating] = React.useState(false);
  const [isMoving, setIsMoving] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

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
    namespace: 'default',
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
    await queryClient.invalidateQueries({ queryKey: ['namespacesList'] });
    for (const k of options?.invalidateKeys || []) {
      await queryClient.invalidateQueries({ queryKey: k });
    }
  };

  const normalizedPreview = React.useMemo(() => {
    const raw = form.topic.trim();
    if (!raw) return `/${form.namespace || 'default'}/<topic-name>`;
    if (raw.startsWith('/')) return raw;
    if (raw.includes('/')) return `/${raw}`;
    return `/${form.namespace || 'default'}/${raw}`;
  }, [form.topic, form.namespace]);

  const canMoveCluster =
    typeof options?.activeBrokerCount !== 'number' || options.activeBrokerCount >= 2;

  const CreateDialog = (
    <Dialog open={openCreate} onClose={() => !isCreating && setOpenCreate(false)} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <AddIcon color="primary" /> Create Topic
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
            <TextField
              select
              label="Namespace"
              value={form.namespace}
              onChange={(e) => setForm((s) => ({ ...s, namespace: e.target.value }))}
              sx={{ minWidth: { sm: 170 } }}
            >
              {namespaceOptions.map((ns) => (
                <MenuItem key={ns} value={ns}>
                  {ns}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              autoFocus
              label="Topic Name"
              placeholder="e.g. orders-events"
              value={form.topic}
              onChange={(e) => setForm((s) => ({ ...s, topic: e.target.value }))}
              fullWidth
            />
          </Stack>

          <Box
            sx={{
              px: 1.5,
              py: 1,
              borderRadius: 2,
              bgcolor: 'action.hover',
              border: '1px solid',
              borderColor: 'divider',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              flexWrap: 'wrap',
            }}
          >
            <Typography variant="caption" color="text.secondary">
              Resolved topic path:
            </Typography>
            <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
              {normalizedPreview}
            </Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
            <TextField
              select
              label="Dispatch Strategy"
              value={form.dispatch_strategy}
              onChange={(e) =>
                setForm((s) => ({
                  ...s,
                  dispatch_strategy: e.target.value as TopicForm['dispatch_strategy'],
                }))
              }
              helperText={
                form.dispatch_strategy === 'reliable'
                  ? 'Durable WAL persistence with guaranteed replay'
                  : 'Low-latency volatile in-memory dispatch'
              }
              fullWidth
            >
              <MenuItem value="non_reliable">Non-Reliable (Low Latency)</MenuItem>
              <MenuItem value="reliable">Reliable (Durable WAL)</MenuItem>
            </TextField>

            <TextField
              label="Partitions (optional)"
              type="number"
              slotProps={{ htmlInput: { min: 0 } }}
              value={form.partitions}
              onChange={(e) => setForm((s) => ({ ...s, partitions: e.target.value }))}
              helperText="Leave empty for non-partitioned"
              sx={{ minWidth: { sm: 180 } }}
            />
          </Stack>

          <TextField
            select
            label="Schema Subject (optional)"
            value={form.schema_subject}
            onChange={(e) => setForm((s) => ({ ...s, schema_subject: e.target.value }))}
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

          <Box>
            <Button
              size="small"
              color="inherit"
              endIcon={showAdvancedCreate ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={() => setShowAdvancedCreate((v) => !v)}
              sx={{ px: 0.5 }}
            >
              {showAdvancedCreate ? 'Hide Advanced Options' : 'Advanced Options'}
            </Button>
            <Collapse in={showAdvancedCreate}>
              <Box pt={1.5}>
                <TextField
                  label="Stream Intent (optional)"
                  size="small"
                  value={form.intent}
                  placeholder="e.g. agent_event_mesh"
                  onChange={(e) => setForm((s) => ({ ...s, intent: e.target.value }))}
                  fullWidth
                />
              </Box>
            </Collapse>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" disabled={isCreating} onClick={() => setOpenCreate(false)}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={isCreating || !form.topic.trim()}
          startIcon={isCreating ? <CircularProgress size={16} color="inherit" /> : <AddIcon />}
          onClick={async () => {
            setIsCreating(true);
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
                topic: form.topic.trim(),
                dispatch_strategy: form.dispatch_strategy,
              };
              if (!form.topic.trim().startsWith('/') && form.namespace.trim()) {
                body.namespace = form.namespace.trim();
              }
              if (form.partitions) body.partitions = Number(form.partitions);
              if (form.schema_subject.trim()) body.schema_subject = form.schema_subject.trim();
              if (form.intent.trim()) body.intent = form.intent.trim();

              await postJson<{ success: boolean; message: string }>('/ui/v1/topics/actions', body);
              showToast(`Created topic ${normalizedPreview}`, 'success');
              setOpenCreate(false);
              setShowAdvancedCreate(false);
              setForm((s) => ({ ...s, topic: '', partitions: '', schema_subject: '', intent: '' }));
              boostPolling(10000);
              await invalidate();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to create topic';
              showToast(msg, 'error');
            } finally {
              setIsCreating(false);
            }
          }}
        >
          {isCreating ? 'Creating…' : 'Create Topic'}
        </Button>
      </DialogActions>
    </Dialog>
  );

  const UnloadDialog = (
    <Dialog open={!!openUnload?.open} onClose={() => !isMoving && setOpenUnload(null)} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <MoveIcon color="warning" /> Move Topic to Another Broker
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={0.5}>
          <Box
            sx={{
              p: 1.5,
              borderRadius: 2,
              bgcolor: 'action.hover',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
              Topic
            </Typography>
            <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 1.25 }}>
              {openUnload?.topic || ''}
            </Typography>
            <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap">
              <Chip
                size="small"
                variant="outlined"
                label={
                  openUnload?.currentBrokerId
                    ? `Broker ${formatShortId(openUnload.currentBrokerId)}`
                    : 'Current Broker'
                }
              />
              <ArrowForwardIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
              <Chip size="small" color="primary" label="Load Manager Auto-Select" />
            </Stack>
          </Box>

          {!canMoveCluster ? (
            <Alert severity="warning">
              At least 2 active brokers are required to migrate a topic to another broker.
            </Alert>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Unloads topic ownership from its current broker so clients transparently reconnect to the newly assigned broker.
            </Typography>
          )}

          {!String(openUnload?.topic || '').startsWith('/') && (
            <TextField
              label="Namespace"
              size="small"
              value={form._tmpUnloadNs || ''}
              onChange={(e) => setForm((s) => ({ ...s, _tmpUnloadNs: e.target.value }))}
              fullWidth
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" disabled={isMoving} onClick={() => setOpenUnload(null)}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="warning"
          disabled={isMoving || !canMoveCluster}
          startIcon={isMoving ? <CircularProgress size={16} color="inherit" /> : <MoveIcon />}
          onClick={async () => {
            if (!openUnload?.topic) return;
            setIsMoving(true);
            try {
              const needsNs = !String(openUnload.topic).startsWith('/');
              const body: { action: 'unload'; topic: string; namespace?: string } = {
                action: 'unload',
                topic: openUnload.topic,
              };
              if (needsNs && form._tmpUnloadNs) body.namespace = form._tmpUnloadNs;
              await postJson<{ success: boolean; message: string }>('/ui/v1/topics/actions', body);
              showToast(`Reassigned ${openUnload.topic} to load manager`, 'success');
              setOpenUnload(null);
              boostPolling(12000);
              await invalidate();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to move topic';
              showToast(msg, 'error');
            } finally {
              setIsMoving(false);
            }
          }}
        >
          {isMoving ? 'Moving…' : 'Move Topic'}
        </Button>
      </DialogActions>
    </Dialog>
  );

  const DeleteDialog = (
    <Dialog open={!!openDelete?.open} onClose={() => !isDeleting && setOpenDelete(null)} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <DeleteIcon color="error" /> Delete Topic
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={0.5}>
          <Typography variant="body2" color="text.secondary">
            Permanently delete this topic and its subscriptions? This cannot be undone.
          </Typography>
          <Box
            sx={{
              p: 1.5,
              borderRadius: 2,
              bgcolor: 'action.hover',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
              {openDelete?.topic || ''}
            </Typography>
          </Box>
          {!String(openDelete?.topic || '').startsWith('/') && (
            <TextField
              label="Namespace"
              size="small"
              value={form._tmpDeleteNs || ''}
              onChange={(e) => setForm((s) => ({ ...s, _tmpDeleteNs: e.target.value }))}
              fullWidth
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" disabled={isDeleting} onClick={() => setOpenDelete(null)}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          disabled={isDeleting}
          startIcon={isDeleting ? <CircularProgress size={16} color="inherit" /> : <DeleteIcon />}
          onClick={async () => {
            if (!openDelete?.topic) return;
            setIsDeleting(true);
            try {
              const needsNs = !String(openDelete.topic).startsWith('/');
              const body: { action: 'delete'; topic: string; namespace?: string } = {
                action: 'delete',
                topic: openDelete.topic,
              };
              if (needsNs && form._tmpDeleteNs) body.namespace = form._tmpDeleteNs;
              await postJson<{ success: boolean; message: string }>('/ui/v1/topics/actions', body);
              showToast(`Deleted topic ${openDelete.topic}`, 'success');
              setOpenDelete(null);
              boostPolling(10000);
              await invalidate();
              options?.onDeleted?.();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to delete topic';
              showToast(msg, 'error');
            } finally {
              setIsDeleting(false);
            }
          }}
        >
          {isDeleting ? 'Deleting…' : 'Delete Topic'}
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
    openUnloadDialog: (topic: string, currentBrokerId?: string) =>
      setOpenUnload({ open: true, topic, currentBrokerId }),
    openDeleteDialog: (topic: string) => setOpenDelete({ open: true, topic }),
    Dialogs,
  } as const;
};
