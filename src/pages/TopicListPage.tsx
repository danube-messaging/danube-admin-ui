import { Alert, Box, Button, Card, Chip, IconButton, Tooltip } from '@mui/material';
import {
  DataGrid,
  type GridColDef,
  type GridRenderCellParams,
  type GridRowParams,
  GridToolbarColumnsButton,
  GridToolbarContainer,
  GridToolbarQuickFilter,
} from '@mui/x-data-grid';
import DeleteIcon from '@mui/icons-material/DeleteOutlineOutlined';
import AddIcon from '@mui/icons-material/AddOutlined';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import TopicIcon from '@mui/icons-material/TopicOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import { useNavigate } from 'react-router-dom';
import { useTopicsList, type TopicRow } from '../features/topics/api';
import { useClusterPage } from '../features/cluster/api';
import { useTopicActions } from '../features/topics/TopicsActions';
import { PageHeader } from '../components/common/PageHeader';
import { BrokerIdBadge } from '../components/common/BrokerIdBadge';
import { EmptyState } from '../components/common/EmptyState';
import { SkeletonTable } from '../components/common/SkeletonLoader';
import { ErrorFallback } from '../components/common/ErrorFallback';

const QuickToolbar = () => (
  <GridToolbarContainer sx={{ p: 1, gap: 1 }}>
    <GridToolbarColumnsButton />
    <Box sx={{ flexGrow: 1 }} />
    <GridToolbarQuickFilter debounceMs={300} />
  </GridToolbarContainer>
);

export const TopicListPage: React.FC = () => {
  const navigate = useNavigate();
  const { data: clusterData } = useClusterPage();
  const { data, isLoading, error, refetch } = useTopicsList();

  const activeBrokerCount = (clusterData?.brokers || []).filter(
    (b) => (b.broker_status || '').toLowerCase() === 'active'
  ).length;
  const canMoveTopic = activeBrokerCount >= 2;

  const { openCreateDialog, openUnloadDialog, openDeleteDialog, Dialogs } = useTopicActions({
    activeBrokerCount,
  });

  if (isLoading) {
    return <SkeletonTable rowsCount={10} />;
  }

  if (error) {
    return <ErrorFallback message={String(error.message || error)} onRetry={refetch} />;
  }

  const rows = data?.rows || [];

  const handleTopicClick = (topicName: string) => {
    navigate(`/topics/${encodeURIComponent(topicName)}`);
  };

  const columns: GridColDef<TopicRow>[] = [
    {
      field: 'broker_id',
      headerName: 'Broker',
      width: 195,
      renderCell: (params: GridRenderCellParams<TopicRow>) => (
        <BrokerIdBadge id={params.row.broker_id} to={`/brokers/${params.row.broker_id}`} />
      ),
    },
    { field: 'name', headerName: 'Topic Name', flex: 1, minWidth: 260 },
    {
      field: 'delivery',
      headerName: 'Delivery',
      width: 145,
      sortable: true,
      renderCell: (params: GridRenderCellParams<TopicRow>) => (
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
      renderCell: (params: GridRenderCellParams<TopicRow>) => (
        <Tooltip title={canMoveTopic ? 'Move topic to another broker' : 'Requires 2+ active brokers'}>
          <span>
            <IconButton
              size="small"
              color="primary"
              aria-label="move topic"
              disabled={!canMoveTopic}
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation();
                openUnloadDialog(String(params.row.name), String(params.row.broker_id));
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
      renderCell: (params: GridRenderCellParams<TopicRow>) => (
        <Tooltip title="Delete topic">
          <IconButton
            size="small"
            color="error"
            aria-label="delete topic"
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

  return (
    <Box>
      {data?.errors && data.errors.length > 0 && (
        <Box mb={2}>
          {data.errors.map((e: string, i: number) => (
            <Alert severity="warning" key={i} sx={{ mb: 1 }}>
              {e}
            </Alert>
          ))}
        </Box>
      )}

      <PageHeader
        title="Topics"
        subtitle="Cluster-wide topics across active brokers"
        icon={<TopicIcon />}
        badges={<Chip size="small" variant="outlined" label={`${rows.length} Total`} />}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => openCreateDialog()}>
            Create Topic
          </Button>
        }
      />

      {rows.length === 0 ? (
        <Card variant="outlined">
          <EmptyState
            icon={<TopicIcon />}
            title="No Topics Yet"
            description="Create a topic to start publishing and subscribing to event streams."
            action={
              <Button variant="contained" startIcon={<AddIcon />} onClick={() => openCreateDialog()}>
                Create First Topic
              </Button>
            }
          />
        </Card>
      ) : (
        <Card variant="outlined">
          <DataGrid<TopicRow>
            rows={rows}
            columns={columns}
            disableRowSelectionOnClick
            onRowClick={(params: GridRowParams<TopicRow>) => handleTopicClick(String(params.row.name))}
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

      {Dialogs}
    </Box>
  );
};
