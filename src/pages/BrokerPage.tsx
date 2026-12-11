import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import { LineChart } from '@mui/x-charts';
import {
  DataGrid,
  type GridColDef,
  type GridRenderCellParams,
  type GridRowParams,
  GridToolbarColumnsButton,
  GridToolbarContainer,
  GridToolbarQuickFilter,
} from '@mui/x-data-grid';
import { useNavigate, useParams } from 'react-router-dom';
import AddIcon from '@mui/icons-material/AddOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutlineOutlined';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import DnsIcon from '@mui/icons-material/DnsOutlined';
import CheckIcon from '@mui/icons-material/Check';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import EqualizerIcon from '@mui/icons-material/Equalizer';
import SyncIcon from '@mui/icons-material/Sync';
import TrafficIcon from '@mui/icons-material/SwapCallsOutlined';
import PeopleIcon from '@mui/icons-material/PeopleOutline';
import RefreshIcon from '@mui/icons-material/Refresh';
import TopicIcon from '@mui/icons-material/TopicOutlined';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLongOutlined';

import {
  useBrokerLogs,
  useBrokerPage,
  useBrokerSeries,
  type BrokerSeriesItem,
  type BrokerTopic,
} from '../features/broker/api';
import { useClusterPage } from '../features/cluster/api';
import { useClusterActions } from '../features/cluster/ClusterActions';
import { useTopicActions } from '../features/topics/TopicsActions';
import { SkeletonBrokerPage } from '../components/common/SkeletonLoader';
import { ErrorFallback } from '../components/common/ErrorFallback';
import { PageHeader } from '../components/common/PageHeader';
import { BrokerIdBadge } from '../components/common/BrokerIdBadge';
import { EmptyState } from '../components/common/EmptyState';
import { formatBytes, formatRate, formatShortId, formatTimestamp } from '../components/common/format';

type BrokerTopicRow = {
  id: string;
  name: string;
  delivery: string;
  producers: number;
  consumers: number;
  subscriptions: number;
};

function alignSeriesPair(a?: BrokerSeriesItem, b?: BrokerSeriesItem) {
  const ma = new Map<number, number>();
  const mb = new Map<number, number>();
  for (const [ts, v] of a?.points || []) ma.set(ts, v);
  for (const [ts, v] of b?.points || []) mb.set(ts, v);
  const xs = Array.from(new Set<number>([...ma.keys(), ...mb.keys()])).sort((x, y) => x - y);
  return {
    xData: xs.map((t) => new Date(t)),
    ya: xs.map((t) => (ma.has(t) ? (ma.get(t) as number) : null)),
    yb: xs.map((t) => (mb.has(t) ? (mb.get(t) as number) : null)),
  };
}

function logLevelColor(level: string): 'error' | 'warning' | 'info' | 'default' {
  const l = level.toUpperCase();
  if (l === 'ERROR') return 'error';
  if (l === 'WARN') return 'warning';
  if (l === 'INFO') return 'info';
  return 'default';
}

const QuickToolbar = () => (
  <GridToolbarContainer sx={{ p: 1, gap: 1 }}>
    <GridToolbarColumnsButton />
    <Box sx={{ flexGrow: 1 }} />
    <GridToolbarQuickFilter debounceMs={300} />
  </GridToolbarContainer>
);

export const BrokerPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [tab, setTab] = useState(0);
  const [range, setRange] = useState<{ from: number; to: number; step: string }>(() => {
    const to = Math.floor(Date.now() / 1000);
    return { from: to - 15 * 60, to, step: '15s' };
  });
  const [logLevel, setLogLevel] = useState<string>('ALL');
  const [logSearch, setLogSearch] = useState<string>('');

  const { data: clusterData } = useClusterPage();
  const { data, isLoading, error, refetch } = useBrokerPage(id);
  const seriesQuery = useBrokerSeries(id, range);
  const logsQuery = useBrokerLogs(id, { level: logLevel, contains: logSearch, limit: 200 });

  const clusterBrokers = clusterData?.brokers || [];
  const activeBrokerCount = clusterBrokers.filter(
    (b) => (b.broker_status || '').toLowerCase() === 'active'
  ).length;
  const canMultiBrokerOps = activeBrokerCount >= 2;

  const {
    openUnloadDialog: openBrokerUnload,
    openActivateDialog: openBrokerActivate,
    Dialogs: BrokerDialogs,
  } = useClusterActions({ invalidateKeys: [['broker', id]] });

  const { openCreateDialog, openUnloadDialog, openDeleteDialog, Dialogs: TopicDialogs } =
    useTopicActions({
      invalidateKeys: [['broker', id]],
      activeBrokerCount,
    });

  const msgSeries = useMemo(() => {
    const list = seriesQuery.data?.series || [];
    return alignSeriesPair(
      list.find((s) => s.name === 'messages_in_rate'),
      list.find((s) => s.name === 'messages_out_rate')
    );
  }, [seriesQuery.data]);

  const bytesSeries = useMemo(() => {
    const list = seriesQuery.data?.series || [];
    return alignSeriesPair(
      list.find((s) => s.name === 'bytes_in_rate'),
      list.find((s) => s.name === 'bytes_out_rate')
    );
  }, [seriesQuery.data]);

  const rpcSeries = useMemo(() => {
    const list = seriesQuery.data?.series || [];
    return alignSeriesPair(list.find((s) => s.name === 'rpc_rate'), undefined);
  }, [seriesQuery.data]);

  if (isLoading) {
    return <SkeletonBrokerPage />;
  }

  if (error) {
    return <ErrorFallback message={error.message} onRetry={refetch} />;
  }

  const { broker, metrics, topics, errors } = data || {};
  const statusLower = (broker?.broker_status || '').toLowerCase();
  const canActivate = statusLower === 'drained' || statusLower === 'draining';
  const canUnload = statusLower === 'active' && canMultiBrokerOps;

  const topicRows: BrokerTopicRow[] = ((topics as BrokerTopic[]) || []).map((t) => ({
    id: t.name,
    name: t.name,
    delivery: t.delivery,
    producers: t.producers_connected,
    consumers: t.consumers_connected,
    subscriptions: t.subscriptions,
  }));

  const topicColumns: GridColDef<BrokerTopicRow>[] = [
    { field: 'name', headerName: 'Topic Name', flex: 1, minWidth: 220 },
    {
      field: 'delivery',
      headerName: 'Delivery',
      width: 145,
      renderCell: (params: GridRenderCellParams<BrokerTopicRow>) => (
        <Chip
          icon={
            params.row.delivery === 'Reliable' ? (
              <CheckCircleOutlinedIcon fontSize="small" />
            ) : (
              <WarningAmberOutlinedIcon fontSize="small" />
            )
          }
          label={params.row.delivery === 'Reliable' ? 'Reliable' : 'NonReliable'}
          color={params.row.delivery === 'Reliable' ? 'success' : 'warning'}
          size="small"
          variant="outlined"
        />
      ),
    },
    { field: 'producers', headerName: 'Producers', width: 120, type: 'number' },
    { field: 'subscriptions', headerName: 'Subscriptions', width: 135, type: 'number' },
    { field: 'consumers', headerName: 'Consumers', width: 120, type: 'number' },
    {
      field: 'move',
      headerName: 'Move',
      width: 80,
      sortable: false,
      filterable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: (params: GridRenderCellParams<BrokerTopicRow>) => (
        <Tooltip title={canMultiBrokerOps ? 'Move topic to another broker' : 'Requires 2+ active brokers'}>
          <span>
            <IconButton
              color="primary"
              aria-label="move topic"
              size="small"
              disabled={!canMultiBrokerOps}
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation();
                openUnloadDialog(String(params.row.name), id);
              }}
            >
              <MoveIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      ),
    },
    {
      field: 'delete',
      headerName: 'Delete',
      width: 85,
      sortable: false,
      filterable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: (params: GridRenderCellParams<BrokerTopicRow>) => (
        <Tooltip title="Delete topic">
          <IconButton
            color="error"
            aria-label="delete topic"
            size="small"
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              openDeleteDialog(String(params.row.name));
            }}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  const logEntries = logsQuery.data?.entries || [];
  const resolvedId = broker?.broker_id || id || '';

  return (
    <Box>
      {errors && errors.length > 0 && (
        <Box mb={2}>
          {errors.map((e: string, i: number) => (
            <Alert severity="warning" key={i} sx={{ mb: 1 }}>
              {e}
            </Alert>
          ))}
        </Box>
      )}

      {statusLower === 'draining' && (
        <Alert severity="warning" sx={{ mb: 2.5 }}>
          <Typography variant="body2" fontWeight={600} mb={0.75}>
            Broker is draining — migrating {metrics?.topics_owned ?? 0} remaining topic(s) to peer brokers…
          </Typography>
          <LinearProgress color="warning" sx={{ height: 5, borderRadius: 2 }} />
        </Alert>
      )}

      <PageHeader
        title={`Broker ${formatShortId(resolvedId)}`}
        subtitle={`${broker?.broker_addr || ''} · Admin ${broker?.admin_addr || '—'}`}
        icon={<DnsIcon />}
        breadcrumbs={[
          { label: 'Cluster', to: '/cluster' },
          { label: `Broker ${formatShortId(resolvedId)}` },
        ]}
        badges={
          <>
            {resolvedId && <BrokerIdBadge id={resolvedId} showPrefix={false} variant="caption" />}
            <Chip
              size="small"
              label={broker?.broker_status || 'Unknown'}
              color={
                statusLower === 'active'
                  ? 'success'
                  : statusLower === 'draining'
                    ? 'warning'
                    : statusLower === 'drained'
                      ? 'error'
                      : 'default'
              }
            />
            <Chip size="small" variant="outlined" label={broker?.broker_role || 'Unknown role'} />
            <Chip
              size="small"
              variant="outlined"
              color={data?.telemetry_source === 'none' ? 'warning' : 'primary'}
              label={`Telemetry: ${data?.telemetry_source || 'none'}`}
            />
          </>
        }
        actions={
          <>
            {clusterBrokers.length > 1 && (
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel id="broker-switcher-label">Switch Broker</InputLabel>
                <Select
                  labelId="broker-switcher-label"
                  label="Switch Broker"
                  value={id || ''}
                  onChange={(e) => navigate(`/brokers/${encodeURIComponent(e.target.value)}`)}
                >
                  {clusterBrokers.map((b) => (
                    <MenuItem key={b.broker_id} value={b.broker_id}>
                      Broker {formatShortId(b.broker_id)} ({b.broker_status || 'active'})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {canActivate && id && (
              <Button
                variant="outlined"
                color="success"
                startIcon={<CheckIcon />}
                onClick={() => openBrokerActivate(id)}
              >
                Activate Broker
              </Button>
            )}
            {id && (
              <Tooltip
                title={
                  canUnload
                    ? 'Unload and drain broker'
                    : !canMultiBrokerOps
                      ? 'Requires at least 2 active brokers'
                      : 'Unload requires Active broker state'
                }
              >
                <span>
                  <Button
                    variant="outlined"
                    color="warning"
                    startIcon={<MoveIcon />}
                    disabled={!canUnload}
                    onClick={() => openBrokerUnload(id, metrics?.topics_owned)}
                  >
                    Unload Broker
                  </Button>
                </span>
              </Tooltip>
            )}
          </>
        }
      />

      {/* Broker KPI Row */}
      <Grid container spacing={2.5} mb={3}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  TOPICS OWNED
                </Typography>
                <EqualizerIcon color="primary" fontSize="small" />
              </Stack>
              <Typography variant="h4" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {metrics?.topics_owned ?? 0}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {metrics?.subscriptions_total ?? 0} active subscriptions
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  LIVE THROUGHPUT (1M)
                </Typography>
                <TrafficIcon color="primary" fontSize="small" />
              </Stack>
              <Typography variant="h5" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatRate(metrics?.messages_in_rate ?? 0)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Out {formatRate(metrics?.messages_out_rate ?? 0)} · {formatBytes(metrics?.bytes_in_rate ?? 0)}/s in
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  ACTIVE CLIENTS
                </Typography>
                <PeopleIcon color="primary" fontSize="small" />
              </Stack>
              <Typography variant="h4" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {(metrics?.producers_connected ?? 0) + (metrics?.consumers_connected ?? 0)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {metrics?.producers_connected ?? 0} producers · {metrics?.consumers_connected ?? 0} consumers
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  CUMULATIVE I/O & RPCS
                </Typography>
                <SyncIcon color="primary" fontSize="small" />
              </Stack>
              <Typography variant="h5" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {(metrics?.rpc_total ?? 0).toLocaleString()} RPCs
              </Typography>
              <Typography variant="caption" color="text.secondary">
                In {formatBytes(metrics?.inbound_bytes_total ?? 0)} · Out {formatBytes(metrics?.outbound_bytes_total ?? 0)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tab} onChange={(_e, v: number) => setTab(v)} aria-label="broker detail tabs">
          <Tab label="Metrics & Charts" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label={`Topics (${topicRows.length})`} sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Broker Logs" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>
      </Box>

      {/* Tab 0: Charts */}
      {tab === 0 && (
        <Box>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            gap={2}
            mb={2.5}
          >
            <Typography variant="body2" color="text.secondary">
              Source: <strong>{seriesQuery.data?.telemetry_source || data?.telemetry_source || '—'}</strong>
            </Typography>
            <Stack direction="row" gap={1.5} alignItems="center">
              <ToggleButtonGroup
                exclusive
                size="small"
                value={range.to - range.from}
                onChange={(_e, val: number | null) => {
                  if (!val) return;
                  const now = Math.floor(Date.now() / 1000);
                  setRange({ from: now - val, to: now, step: range.step });
                }}
              >
                <ToggleButton value={15 * 60}>15m</ToggleButton>
                <ToggleButton value={60 * 60}>1h</ToggleButton>
                <ToggleButton value={6 * 60 * 60}>6h</ToggleButton>
              </ToggleButtonGroup>
              <FormControl size="small" sx={{ minWidth: 96 }}>
                <InputLabel id="broker-step-label">Step</InputLabel>
                <Select
                  labelId="broker-step-label"
                  label="Step"
                  value={range.step}
                  onChange={(e: SelectChangeEvent<string>) =>
                    setRange((r) => ({ ...r, step: e.target.value }))
                  }
                >
                  <MenuItem value="15s">15s</MenuItem>
                  <MenuItem value="30s">30s</MenuItem>
                  <MenuItem value="1m">1m</MenuItem>
                </Select>
              </FormControl>
            </Stack>
          </Stack>

          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Card variant="outlined">
                <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    Messages In vs Out (msg/s)
                  </Typography>
                  {msgSeries.xData.length === 0 ? (
                    <EmptyState title="No message samples yet" description="Waiting for telemetry samples in this time window." py={5} />
                  ) : (
                    <Box sx={{ width: '100%', height: 260 }}>
                      <LineChart
                        xAxis={[{ scaleType: 'time', data: msgSeries.xData }]}
                        series={[
                          {
                            id: 'in',
                            label: 'messages_in/s',
                            data: msgSeries.ya as number[],
                            color: 'var(--danube-palette-primary-main)',
                            showMark: false,
                          },
                          {
                            id: 'out',
                            label: 'messages_out/s',
                            data: msgSeries.yb as number[],
                            color: 'var(--danube-palette-info-main)',
                            showMark: false,
                          },
                        ]}
                        height={250}
                        margin={{ left: 48, right: 16, top: 16, bottom: 28 }}
                        grid={{ horizontal: true }}
                      />
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, lg: 6 }}>
              <Card variant="outlined">
                <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    Bytes In vs Out (B/s)
                  </Typography>
                  {bytesSeries.xData.length === 0 ? (
                    <EmptyState title="No byte rate samples yet" description="Waiting for telemetry samples in this time window." py={5} />
                  ) : (
                    <Box sx={{ width: '100%', height: 260 }}>
                      <LineChart
                        xAxis={[{ scaleType: 'time', data: bytesSeries.xData }]}
                        series={[
                          {
                            id: 'bin',
                            label: 'bytes_in/s',
                            data: bytesSeries.ya as number[],
                            color: 'var(--danube-palette-success-main)',
                            showMark: false,
                          },
                          {
                            id: 'bout',
                            label: 'bytes_out/s',
                            data: bytesSeries.yb as number[],
                            color: 'var(--danube-palette-warning-main)',
                            showMark: false,
                          },
                        ]}
                        height={250}
                        margin={{ left: 56, right: 16, top: 16, bottom: 28 }}
                        grid={{ horizontal: true }}
                      />
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Card variant="outlined">
                <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    Broker RPC Rate (req/s)
                  </Typography>
                  {rpcSeries.xData.length === 0 ? (
                    <EmptyState title="No RPC samples yet" description="RPC rate history will appear as client or admin traffic runs." py={4} />
                  ) : (
                    <Box sx={{ width: '100%', height: 230 }}>
                      <LineChart
                        xAxis={[{ scaleType: 'time', data: rpcSeries.xData }]}
                        series={[
                          {
                            id: 'rpc',
                            label: 'rpc/s',
                            data: rpcSeries.ya as number[],
                            color: 'var(--danube-palette-primary-main)',
                            showMark: false,
                          },
                        ]}
                        height={220}
                        margin={{ left: 48, right: 16, top: 16, bottom: 28 }}
                        grid={{ horizontal: true }}
                      />
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      )}

      {/* Tab 1: Topics */}
      {tab === 1 && (
        <Box>
          <Box display="flex" justifyContent="flex-end" mb={2}>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => openCreateDialog()}>
              Create Topic
            </Button>
          </Box>
          {topicRows.length === 0 ? (
            <Card variant="outlined">
              <EmptyState
                icon={<TopicIcon />}
                title="No Topics Assigned to This Broker"
                description="Create a topic or rebalance existing topics onto this broker."
                action={
                  <Button variant="contained" startIcon={<AddIcon />} onClick={() => openCreateDialog()}>
                    Create Topic
                  </Button>
                }
              />
            </Card>
          ) : (
            <Card variant="outlined">
              <DataGrid<BrokerTopicRow>
                rows={topicRows}
                columns={topicColumns}
                disableRowSelectionOnClick
                onRowClick={(params: GridRowParams<BrokerTopicRow>) =>
                  navigate(`/topics/${encodeURIComponent(String(params.id))}`)
                }
                initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
                pageSizeOptions={[10, 25, 50]}
                slots={{ toolbar: QuickToolbar }}
                autoHeight
                sx={{
                  border: 0,
                  '& .MuiDataGrid-row': { cursor: 'pointer' },
                }}
              />
            </Card>
          )}
        </Box>
      )}

      {/* Tab 2: Broker Logs */}
      {tab === 2 && (
        <Box>
          <Card variant="outlined" sx={{ mb: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ xs: 'stretch', sm: 'center' }}>
                <FormControl size="small" sx={{ minWidth: 130 }}>
                  <InputLabel id="log-level-label">Level</InputLabel>
                  <Select
                    labelId="log-level-label"
                    label="Level"
                    value={logLevel}
                    onChange={(e) => setLogLevel(e.target.value)}
                  >
                    <MenuItem value="ALL">ALL</MenuItem>
                    <MenuItem value="ERROR">ERROR</MenuItem>
                    <MenuItem value="WARN">WARN</MenuItem>
                    <MenuItem value="INFO">INFO</MenuItem>
                    <MenuItem value="DEBUG">DEBUG</MenuItem>
                  </Select>
                </FormControl>

                <TextField
                  size="small"
                  label="Filter message text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  sx={{ flexGrow: 1 }}
                />

                <Chip
                  size="small"
                  variant="outlined"
                  label={`${logEntries.length} shown · ${logsQuery.data?.total_buffered ?? 0} buffered`}
                />

                <Button
                  variant="outlined"
                  startIcon={<RefreshIcon />}
                  onClick={() => logsQuery.refetch()}
                  disabled={logsQuery.isFetching}
                >
                  Refresh
                </Button>
              </Stack>
            </CardContent>
          </Card>

          {logsQuery.error ? (
            <Alert severity="error">{logsQuery.error.message}</Alert>
          ) : (
            <Card variant="outlined">
              <Box
                sx={{
                  maxHeight: 480,
                  overflowY: 'auto',
                  p: 1.5,
                  fontFamily: '"Fira Code", monospace',
                  fontSize: '0.8rem',
                }}
              >
                {logEntries.length === 0 ? (
                  <EmptyState
                    icon={<ReceiptLongIcon />}
                    title="No Log Entries Match Filter"
                    description="Try clearing the message filter or selecting ALL log levels."
                    py={4}
                  />
                ) : (
                  logEntries.map((entry, idx) => (
                    <Box
                      key={`${entry.timestamp_ms}-${idx}`}
                      sx={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1.25,
                        py: 0.65,
                        px: 1,
                        borderBottom: idx === logEntries.length - 1 ? 'none' : '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', minWidth: 68 }}>
                        {formatTimestamp(entry.timestamp_ms)}
                      </Typography>
                      <Chip
                        size="small"
                        label={entry.level}
                        color={logLevelColor(entry.level)}
                        variant="outlined"
                        sx={{ height: 18, fontSize: '0.68rem', minWidth: 56 }}
                      />
                      <Typography variant="caption" color="primary.main" sx={{ fontFamily: 'monospace', minWidth: 140 }}>
                        {entry.target}
                      </Typography>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace', wordBreak: 'break-word', flexGrow: 1 }}>
                        {entry.message}
                      </Typography>
                    </Box>
                  ))
                )}
              </Box>
            </Card>
          )}
        </Box>
      )}

      {BrokerDialogs}
      {TopicDialogs}
    </Box>
  );
};
