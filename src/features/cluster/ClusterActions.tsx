import React from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import CheckIcon from '@mui/icons-material/Check';
import { useQueryClient } from '@tanstack/react-query';
import { postJson } from '../../lib/api';
import { useRefresh } from '../../app/RefreshContext';
import { useToast } from '../../components/common/ToastContext';
import { BrokerIdBadge } from '../../components/common/BrokerIdBadge';

export interface UseClusterActionsOptions {
  invalidateKeys?: Array<readonly unknown[]>;
}

type UnloadStats = {
  started?: string;
  total?: string;
  succeeded?: string;
  failed?: string;
  pending?: string;
};

function parseUnloadMessage(msg: string): UnloadStats | null {
  if (!msg.includes('=')) return null;
  const stats: Record<string, string> = {};
  for (const token of msg.split(/\s+/)) {
    const [k, v] = token.split('=');
    if (k && v !== undefined) stats[k] = v;
  }
  if (!stats.total && !stats.started) return null;
  return stats;
}

export const useClusterActions = (options?: UseClusterActionsOptions) => {
  const queryClient = useQueryClient();
  const { boostPolling } = useRefresh();
  const { showToast } = useToast();

  const [openUnload, setOpenUnload] = React.useState<{
    open: boolean;
    broker_id: string;
    topicsOwned?: number;
  } | null>(null);
  const [openActivate, setOpenActivate] = React.useState<{ open: boolean; broker_id: string } | null>(null);

  const [isUnloading, setIsUnloading] = React.useState(false);
  const [isActivating, setIsActivating] = React.useState(false);
  const [dryRunResult, setDryRunResult] = React.useState<{
    message: string;
    parsed: UnloadStats | null;
  } | null>(null);

  const [reason, setReason] = React.useState('admin_activate');

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['clusterPage'] });
    await queryClient.invalidateQueries({ queryKey: ['cluster-balance'] });
    await queryClient.invalidateQueries({ queryKey: ['topicsList'] });
    for (const k of options?.invalidateKeys || []) {
      await queryClient.invalidateQueries({ queryKey: k });
    }
  };

  const closeUnload = () => {
    if (isUnloading) return;
    setOpenUnload(null);
    setDryRunResult(null);
  };

  const executeUnload = async (dryRun: boolean) => {
    if (!openUnload?.broker_id) return;
    setIsUnloading(true);
    try {
      const resp = await postJson<{ success: boolean; message: string }>('/ui/v1/cluster/actions', {
        action: 'unload',
        broker_id: openUnload.broker_id,
        dry_run: dryRun,
      });

      if (dryRun) {
        setDryRunResult({
          message: resp.message,
          parsed: parseUnloadMessage(resp.message),
        });
        showToast('Dry run complete — review migration scope below', 'info');
      } else {
        showToast('Broker unload initiated — monitoring draining transition', 'success');
        setOpenUnload(null);
        setDryRunResult(null);
        boostPolling(15000);
        await invalidate();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to unload broker';
      showToast(msg, 'error');
    } finally {
      setIsUnloading(false);
    }
  };

  const UnloadDialog = (
    <Dialog open={!!openUnload?.open} onClose={closeUnload} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <MoveIcon color="warning" /> Unload Broker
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
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} mb={1}>
              {openUnload?.broker_id && (
                <BrokerIdBadge id={openUnload.broker_id} variant="subtitle1" />
              )}
              {typeof openUnload?.topicsOwned === 'number' && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${openUnload.topicsOwned} topic(s) currently owned`}
                />
              )}
            </Stack>
            <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap">
              <Chip size="small" label="Active" color="success" />
              <ArrowForwardIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
              <Chip size="small" label="Draining" color="warning" />
              <ArrowForwardIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
              <Chip size="small" label="Drained" color="error" variant="outlined" />
            </Stack>
          </Box>

          <Typography variant="body2" color="text.secondary">
            Moves all topics to the other active brokers. The broker gets no topics until you activate it, also
            after a restart.
          </Typography>

          {dryRunResult && (
            <Alert severity="info">
              <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                Dry Run Preview
              </Typography>
              {dryRunResult.parsed ? (
                <Stack direction="row" gap={1} flexWrap="wrap" mt={0.5}>
                  {dryRunResult.parsed.total !== undefined && (
                    <Chip size="small" label={`Total: ${dryRunResult.parsed.total}`} variant="outlined" />
                  )}
                  {dryRunResult.parsed.succeeded !== undefined && (
                    <Chip size="small" color="success" label={`Ready: ${dryRunResult.parsed.succeeded}`} variant="outlined" />
                  )}
                  {dryRunResult.parsed.pending !== undefined && (
                    <Chip size="small" color="warning" label={`Pending: ${dryRunResult.parsed.pending}`} variant="outlined" />
                  )}
                  {dryRunResult.parsed.failed !== undefined && Number(dryRunResult.parsed.failed) > 0 && (
                    <Chip size="small" color="error" label={`Failed: ${dryRunResult.parsed.failed}`} variant="outlined" />
                  )}
                </Stack>
              ) : (
                <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                  {dryRunResult.message}
                </Typography>
              )}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
        <Button color="inherit" disabled={isUnloading} onClick={closeUnload}>
          Cancel
        </Button>
        <Button
          variant="outlined"
          disabled={isUnloading}
          onClick={() => void executeUnload(true)}
        >
          {isUnloading ? 'Checking…' : 'Dry Run'}
        </Button>
        <Button
          variant="contained"
          color="warning"
          disabled={isUnloading}
          startIcon={isUnloading ? <CircularProgress size={16} color="inherit" /> : <MoveIcon />}
          onClick={() => void executeUnload(false)}
        >
          {isUnloading ? 'Unloading…' : dryRunResult ? 'Confirm & Unload' : 'Unload Broker'}
        </Button>
      </DialogActions>
    </Dialog>
  );

  const ActivateDialog = (
    <Dialog
      open={!!openActivate?.open}
      onClose={() => !isActivating && setOpenActivate(null)}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <CheckIcon color="success" /> Activate Broker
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
            {openActivate?.broker_id && (
              <Box mb={1}>
                <BrokerIdBadge id={openActivate.broker_id} variant="subtitle1" />
              </Box>
            )}
            <Stack direction="row" alignItems="center" gap={0.75}>
              <Chip size="small" label="Drained" color="error" variant="outlined" />
              <ArrowForwardIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
              <Chip size="small" label="Active" color="success" />
            </Stack>
          </Box>

          <Typography variant="body2" color="text.secondary">
            Re-enables topic placement for this broker in the Load Manager.
          </Typography>

          <TextField
            label="Audit Reason"
            size="small"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" disabled={isActivating} onClick={() => setOpenActivate(null)}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="success"
          disabled={isActivating}
          startIcon={isActivating ? <CircularProgress size={16} color="inherit" /> : <CheckIcon />}
          onClick={async () => {
            if (!openActivate?.broker_id) return;
            setIsActivating(true);
            try {
              await postJson<{ success: boolean; message: string }>('/ui/v1/cluster/actions', {
                action: 'activate',
                broker_id: openActivate.broker_id,
                reason: reason || 'admin_activate',
              });
              showToast('Broker activated — now accepting topic assignments', 'success');
              setOpenActivate(null);
              boostPolling(12000);
              await invalidate();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to activate broker';
              showToast(msg, 'error');
            } finally {
              setIsActivating(false);
            }
          }}
        >
          {isActivating ? 'Activating…' : 'Activate Broker'}
        </Button>
      </DialogActions>
    </Dialog>
  );

  const Dialogs = (
    <>
      {UnloadDialog}
      {ActivateDialog}
    </>
  );

  return {
    openUnloadDialog: (broker_id: string, topicsOwned?: number) => {
      setDryRunResult(null);
      setOpenUnload({ open: true, broker_id, topicsOwned });
    },
    openActivateDialog: (broker_id: string) => setOpenActivate({ open: true, broker_id }),
    Dialogs,
  } as const;
};
