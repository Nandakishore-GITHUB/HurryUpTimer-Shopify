// web/frontend/pages/Dashboard.jsx
import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Page,
  Layout,
  Card,
  IndexTable,
  Text,
  Button,
  EmptyState,
  Banner,
  Modal,
  Spinner,
  InlineStack,
  Box,
  Tooltip,
  BlockStack,
} from '@shopify/polaris';
import { DeleteIcon, EditIcon, ViewIcon } from '@shopify/polaris-icons';
import { useTimers } from '../hooks/useTimers';
import StatusBadge from '../components/StatusBadge';
import { fetchAnalytics } from '../services/client';

export default function Dashboard() {
  const navigate = useNavigate();
  const { timers, loading, error, removeTimer } = useTimers();

  const [deleteModal, setDeleteModal] = useState({ open: false, timer: null });
  const [deleting, setDeleting]       = useState(false);

  const [analyticsModal, setAnalyticsModal] = useState({
    open: false,
    timer: null,
    loading: false,
    data: null,
    error: null,
  });

  const openDeleteModal = useCallback((timer) => {
    setDeleteModal({ open: true, timer });
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deleteModal.timer) return;
    setDeleting(true);
    await removeTimer(deleteModal.timer._id);
    setDeleting(false);
    setDeleteModal({ open: false, timer: null });
  }, [deleteModal.timer, removeTimer]);

  const openAnalytics = useCallback(async (timer) => {
    setAnalyticsModal({ open: true, timer, loading: true, data: null, error: null });
    try {
      const data = await fetchAnalytics(timer._id);
      setAnalyticsModal((s) => ({ ...s, loading: false, data, error: null }));
    } catch (e) {
      setAnalyticsModal((s) => ({
        ...s,
        loading: false,
        data: null,
        error: e?.message || 'Failed to load analytics',
      }));
    }
  }, []);

  const closeAnalytics = useCallback(() => {
    setAnalyticsModal({ open: false, timer: null, loading: false, data: null, error: null });
  }, []);

  const resourceName = { singular: 'timer', plural: 'timers' };

  const columnHeadings = [
    { title: 'Timer name' },
    { title: 'Type' },
    { title: 'Status' },
    { title: 'Target' },
    { title: 'Impressions' },
    { title: 'Actions' },
  ];

  function targetingLabel(timer) {
    const n = timer.targetIds?.length ?? 0;
    if (timer.targeting === 'all') return 'All products';
    if (timer.targeting === 'products') return `${n} product(s)`;
    if (timer.targeting === 'collections') return `${n} collection(s)`;
    return '—';
  }

  function typeLabel(timer) {
    return timer.type === 'fixed' ? 'Fixed date' : 'Evergreen';
  }

  if (loading) {
    return (
      <Page title="Countdown Timers">
        <Box padding="800">
          <InlineStack align="center">
            <Spinner size="large" />
          </InlineStack>
        </Box>
      </Page>
    );
  }

  return (
    <Page
      title="Countdown Timers"
      primaryAction={{
        content: 'Create timer',
        onAction: () => navigate('/timers/new'),
      }}
    >
      <Layout>
        {error && (
          <Layout.Section>
            <Banner tone="critical" title="Something went wrong">
              <p>{error}</p>
            </Banner>
          </Layout.Section>
        )}

        <Layout.Section>
          <Card padding="0">
            {timers.length === 0 ? (
              <EmptyState
                heading="Create your first countdown timer"
                action={{
                  content: 'Create timer',
                  onAction: () => navigate('/timers/new'),
                }}
                image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              >
                <p>
                  Add urgency to your product pages with countdown timers.
                  Drive more sales with fixed promotions or evergreen urgency.
                </p>
              </EmptyState>
            ) : (
              <IndexTable
                resourceName={resourceName}
                itemCount={timers.length}
                headings={columnHeadings}
                selectable={false}
              >
                {timers.map((timer) => (
                  <IndexTable.Row key={timer._id} id={timer._id} position={0}>

                    <IndexTable.Cell>
                      <Text fontWeight="semibold" as="span">
                        {timer.name}
                      </Text>
                    </IndexTable.Cell>

                    <IndexTable.Cell>
                      <Text as="span" tone="subdued">
                        {typeLabel(timer)}
                      </Text>
                    </IndexTable.Cell>

                    <IndexTable.Cell>
                      <StatusBadge status={timer.status} />
                    </IndexTable.Cell>

                    <IndexTable.Cell>
                      <Text as="span" tone="subdued">
                        {targetingLabel(timer)}
                      </Text>
                    </IndexTable.Cell>

                    <IndexTable.Cell>
                      <InlineStack gap="200" blockAlign="center">
                        <Text as="span">
                          {(timer.impressionCount ?? 0).toLocaleString()}
                        </Text>
                        <Tooltip content="View daily breakdown">
                          <Button
                            icon={ViewIcon}
                            variant="plain"
                            onClick={() => openAnalytics(timer)}
                            accessibilityLabel={`Analytics for ${timer.name}`}
                          />
                        </Tooltip>
                      </InlineStack>
                    </IndexTable.Cell>

                    <IndexTable.Cell>
                      <InlineStack gap="200">
                        <Tooltip content="Edit timer">
                          <Button
                            icon={EditIcon}
                            variant="plain"
                            onClick={() => navigate(`/timers/${timer._id}/edit`)}
                            accessibilityLabel={`Edit ${timer.name}`}
                          />
                        </Tooltip>
                        <Tooltip content="Delete timer">
                          <Button
                            icon={DeleteIcon}
                            variant="plain"
                            tone="critical"
                            onClick={() => openDeleteModal(timer)}
                            accessibilityLabel={`Delete ${timer.name}`}
                          />
                        </Tooltip>
                      </InlineStack>
                    </IndexTable.Cell>

                  </IndexTable.Row>
                ))}
              </IndexTable>
            )}
          </Card>
        </Layout.Section>
      </Layout>

      <Modal
        open={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, timer: null })}
        title="Delete timer?"
        primaryAction={{
          content:     'Delete',
          destructive: true,
          loading:     deleting,
          onAction:    handleDelete,
        }}
        secondaryActions={[{
          content:  'Cancel',
          onAction: () => setDeleteModal({ open: false, timer: null }),
        }]}
      >
        <Modal.Section>
          <Text as="p">
            Are you sure you want to delete{' '}
            <strong>{deleteModal.timer?.name}</strong>? This action cannot be undone.
          </Text>
        </Modal.Section>
      </Modal>

      <Modal
        open={analyticsModal.open}
        onClose={closeAnalytics}
        title={analyticsModal.timer ? `Analytics: ${analyticsModal.timer.name}` : 'Analytics'}
        secondaryActions={[{ content: 'Close', onAction: closeAnalytics }]}
      >
        <Modal.Section>
          {analyticsModal.loading && (
            <InlineStack align="center">
              <Spinner size="small" />
            </InlineStack>
          )}
          {analyticsModal.error && (
            <Banner tone="critical" title="Could not load analytics">
              <p>{analyticsModal.error}</p>
            </Banner>
          )}
          {!analyticsModal.loading && analyticsModal.data && (
            <BlockStack gap="400">
              <Text as="p">
                <strong>Total impressions (all time):</strong>{' '}
                {analyticsModal.data.totalImpressions?.toLocaleString?.() ?? analyticsModal.data.totalImpressions}
              </Text>
              <Text as="h3" variant="headingSm">Last 30 days (daily)</Text>
              {(!analyticsModal.data.daily || analyticsModal.data.daily.length === 0) ? (
                <Text as="p" tone="subdued">No daily rows yet.</Text>
              ) : (
                <BlockStack gap="200">
                  {analyticsModal.data.daily.map((row) => (
                    <InlineStack key={row.date} align="space-between" blockAlign="center">
                      <Text as="span">{row.date}</Text>
                      <Text as="span" fontWeight="semibold">
                        {row.impressionCount?.toLocaleString?.() ?? row.impressionCount}
                      </Text>
                    </InlineStack>
                  ))}
                </BlockStack>
              )}
            </BlockStack>
          )}
        </Modal.Section>
      </Modal>
    </Page>
  );
}
