// web/frontend/components/StatusBadge.jsx
import React from 'react';
import { Badge } from '@shopify/polaris';

// Maps timer status strings to Polaris Badge tones
const STATUS_CONFIG = {
  active:    { tone: 'success',  label: 'Active'    },
  scheduled: { tone: 'info',     label: 'Scheduled' },
  expired:   { tone: 'critical', label: 'Expired'   },
  paused:    { tone: 'warning',  label: 'Paused'    },
};

export default function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || { tone: 'new', label: status };
  return <Badge tone={config.tone}>{config.label}</Badge>;
}