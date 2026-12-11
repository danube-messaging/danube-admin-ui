import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Dialog,
  DialogContent,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined';
import DnsIcon from '@mui/icons-material/DnsOutlined';
import TopicIcon from '@mui/icons-material/TopicOutlined';
import StorageIcon from '@mui/icons-material/StorageOutlined';
import SchemaIcon from '@mui/icons-material/SchemaOutlined';
import SecurityIcon from '@mui/icons-material/ShieldOutlined';
import { useNavigate } from 'react-router-dom';
import { useClusterPage } from '../../features/cluster/api';
import { useTopicsList } from '../../features/topics/api';
import { useNamespaces } from '../../features/namespaces/api';
import { useSchemasList } from '../../features/schemas/api';
import { formatShortId } from '../common/format';

interface QuickJumpItem {
  id: string;
  label: string;
  subtitle?: string;
  category: 'Page' | 'Broker' | 'Topic' | 'Namespace' | 'Schema';
  to: string;
  icon: React.ReactNode;
}

interface QuickJumpDialogProps {
  open: boolean;
  onClose: () => void;
}

export const QuickJumpDialog: React.FC<QuickJumpDialogProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const { data: clusterData } = useClusterPage();
  const { data: topicsData } = useTopicsList();
  const { data: namespacesData } = useNamespaces();
  const { data: schemasData } = useSchemasList();

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo<QuickJumpItem[]>(() => {
    const out: QuickJumpItem[] = [
      { id: 'page-cluster', label: 'Cluster Overview', category: 'Page', to: '/cluster', icon: <DashboardIcon fontSize="small" /> },
      { id: 'page-topics', label: 'Topics', category: 'Page', to: '/topics', icon: <TopicIcon fontSize="small" /> },
      { id: 'page-namespaces', label: 'Namespaces', category: 'Page', to: '/namespaces', icon: <StorageIcon fontSize="small" /> },
      { id: 'page-schemas', label: 'Schema Registry', category: 'Page', to: '/schemas', icon: <SchemaIcon fontSize="small" /> },
      { id: 'page-security', label: 'Security & RBAC', category: 'Page', to: '/security', icon: <SecurityIcon fontSize="small" /> },
    ];

    for (const br of clusterData?.brokers || []) {
      out.push({
        id: `broker-${br.broker_id}`,
        label: `Broker ${formatShortId(br.broker_id)}`,
        subtitle: `${br.broker_id} · ${br.broker_addr} (${br.broker_status || 'active'})`,
        category: 'Broker',
        to: `/brokers/${encodeURIComponent(br.broker_id)}`,
        icon: <DnsIcon fontSize="small" />,
      });
    }

    for (const row of topicsData?.rows || []) {
      out.push({
        id: `topic-${row.id}`,
        label: row.name,
        subtitle: `${row.delivery} · Broker ${formatShortId(row.broker_id)}`,
        category: 'Topic',
        to: `/topics/${encodeURIComponent(row.name)}`,
        icon: <TopicIcon fontSize="small" />,
      });
    }

    for (const ns of namespacesData?.namespaces || []) {
      out.push({
        id: `ns-${ns.name}`,
        label: ns.name,
        subtitle: `${ns.topics.length} topic(s)`,
        category: 'Namespace',
        to: '/namespaces',
        icon: <StorageIcon fontSize="small" />,
      });
    }

    for (const sub of schemasData?.subjects || []) {
      out.push({
        id: `schema-${sub.subject}`,
        label: sub.subject,
        subtitle: `${sub.schema_type} · v${sub.latest_version}`,
        category: 'Schema',
        to: `/schemas/${encodeURIComponent(sub.subject)}`,
        icon: <SchemaIcon fontSize="small" />,
      });
    }

    return out;
  }, [clusterData, topicsData, namespacesData, schemasData]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 12);
    return items
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [items, query]);

  const safeIndex = Math.min(activeIndex, Math.max(0, filtered.length - 1));

  const handleSelect = (item: QuickJumpItem) => {
    onClose();
    navigate(item.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
      );
    } else if (e.key === 'Enter' && filtered[safeIndex]) {
      e.preventDefault();
      handleSelect(filtered[safeIndex]);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogContent sx={{ p: 0 }} onKeyDown={handleKeyDown}>
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <TextField
            autoFocus
            fullWidth
            size="small"
            placeholder="Jump to a broker, topic, namespace, schema, or page…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
              },
            }}
          />
        </Box>

        <List sx={{ maxHeight: 380, overflowY: 'auto', p: 1 }}>
          {filtered.length === 0 ? (
            <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
              No matching resources found.
            </Typography>
          ) : (
            filtered.map((item, idx) => (
              <ListItemButton
                key={item.id}
                selected={idx === safeIndex}
                onClick={() => handleSelect(item)}
                sx={{ borderRadius: 2, mb: 0.25 }}
              >
                <ListItemIcon sx={{ minWidth: 36, color: 'primary.main' }}>{item.icon}</ListItemIcon>
                <ListItemText
                  primary={item.label}
                  secondary={item.subtitle}
                  primaryTypographyProps={{ fontWeight: 600, fontSize: '0.88rem' }}
                  secondaryTypographyProps={{ fontSize: '0.75rem', fontFamily: 'monospace' }}
                />
                <Chip size="small" variant="outlined" label={item.category} sx={{ height: 20, fontSize: '0.68rem' }} />
              </ListItemButton>
            ))
          )}
        </List>
      </DialogContent>
    </Dialog>
  );
};

