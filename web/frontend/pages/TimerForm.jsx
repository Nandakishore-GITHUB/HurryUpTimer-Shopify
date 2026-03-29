// web/frontend/pages/TimerForm.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Page,
  Layout,
  Card,
  FormLayout,
  TextField,
  Select,
  ChoiceList,
  Banner,
  Button,
  InlineStack,
  Box,
  Text,
  Divider,
  Spinner,
  ColorPicker,
  hsbToHex,
  hexToRgb,
  rgbToHsb,
  BlockStack,
} from '@shopify/polaris';
import { useAppBridge } from '@shopify/app-bridge-react';
import { createTimer, updateTimer, fetchTimer } from '../services/client';

// ── Helpers ──────────────────────────────────────────────────────────────────

// Convert a hex string to Polaris HSB color object
function hexToHsb(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return { hue: 0, saturation: 1, brightness: 1 };
  return rgbToHsb(rgb);
}

// Default form state for a brand new timer
const DEFAULT_FORM = {
  name:            '',
  type:            'fixed',
  startDate:       '',
  endDate:         '',
  durationHours:   '1',
  durationMinutes: '0',
  targeting:       ['all'],
  targetIds:       [], // Stores GIDs of selected products/collections
  customText:      'Offer ends in:',
  position:        'above-button',
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function TimerForm() {
  const navigate  = useNavigate();
  const { id }    = useParams();
  const isEditing = Boolean(id);
  const shopify   = useAppBridge();

  // Form field state
  const [form, setForm]           = useState(DEFAULT_FORM);
  const [bgColor, setBgColor]     = useState(hexToHsb('#FF4444'));
  const [textColor, setTextColor] = useState(hexToHsb('#FFFFFF'));

  // UI state
  const [loading, setSaving]   = useState(false);
  const [fetching, setFetching] = useState(isEditing);
  const [errors, setErrors]     = useState({});
  const [banner, setBanner]     = useState(null);


  // ── Load existing timer data when editing ──────────────────────────────────
  useEffect(() => {
    if (!isEditing) return;

    async function loadTimer() {
      try {
        const timer = await fetchTimer(id);
        if (!timer) {
          setBanner({ type: 'critical', message: 'Timer not found.' });
          return;
        }

        const totalMinutes   = Math.floor((timer.duration || 0) / 60000);
        const durationHours  = String(Math.floor(totalMinutes / 60));
        const durationMinutes = String(totalMinutes % 60);

        setForm({
          name:            timer.name,
          type:            timer.type,
          startDate:       timer.startDate ? timer.startDate.slice(0, 16) : '',
          endDate:         timer.endDate   ? timer.endDate.slice(0, 16)   : '',
          durationHours,
          durationMinutes,
          targeting:       [timer.targeting],
          targetIds:       timer.targetIds || [],
          customText:      timer.appearance?.customText || 'Offer ends in:',
          position:        timer.appearance?.position   || 'above-button',
        });

        if (timer.appearance?.backgroundColor) {
          setBgColor(hexToHsb(timer.appearance.backgroundColor));
        }
        if (timer.appearance?.textColor) {
          setTextColor(hexToHsb(timer.appearance.textColor));
        }
      } catch (err) {
        setBanner({ type: 'critical', message: 'Failed to load timer.' });
      } finally {
        setFetching(false);
      }
    }

    loadTimer();
  }, [id, isEditing]);

  // ── Field update helper ────────────────────────────────────────────────────
  const setField = useCallback((field) => (value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }, []);

  // ── Resource Picker (App Bridge 4 imperative API) ───────────────────────
  const openResourcePicker = useCallback(async () => {
    const kind = form.targeting[0];
    if (kind === 'all') return;
    const type = kind === 'products' ? 'product' : 'collection';
    try {
      const result = await shopify.resourcePicker({
        type,
        multiple: true,
        action: 'select',
      });
      if (!result) return;
      const list = Array.isArray(result) ? result : result.selection;
      const ids = (list || []).map((r) => r.id);
      setForm((prev) => ({ ...prev, targetIds: ids }));
    } catch {
      // user dismissed picker
    }
  }, [form.targeting, shopify]);

  // ── Validation ─────────────────────────────────────────────────────────────
  function validate() {
    const errs = {};

    if (!form.name.trim()) {
      errs.name = 'Timer name is required';
    }

    if (form.type === 'fixed') {
      if (!form.startDate) errs.startDate = 'Start date is required';
      if (!form.endDate)   errs.endDate   = 'End date is required';
      if (form.startDate && form.endDate) {
        if (new Date(form.endDate) <= new Date(form.startDate)) {
          errs.endDate = 'End date must be after start date';
        }
      }
    }

    if (form.type === 'evergreen') {
      const hours   = parseInt(form.durationHours, 10);
      const minutes = parseInt(form.durationMinutes, 10);
      if (isNaN(hours) || isNaN(minutes) || (hours === 0 && minutes === 0)) {
        errs.duration = 'Duration must be at least 1 minute';
      }
    }

    // TARGETING VALIDATION: Ensure at least one resource is picked if not 'all'
    if (form.targeting[0] !== 'all' && (!form.targetIds || form.targetIds.length === 0)) {
      errs.targeting = `Please select at least one ${form.targeting[0].slice(0, -1)}`;
    }

    return errs;
  }

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    setBanner(null);

    try {
      // Convert duration fields to milliseconds
      const durationMs =
        form.type === 'evergreen'
          ? (parseInt(form.durationHours, 10) * 60 +
             parseInt(form.durationMinutes, 10)) * 60 * 1000
          : undefined;

      const payload = {
        name:      form.name.trim(),
        type:      form.type,
        startDate: form.type === 'fixed' ? form.startDate : undefined,
        endDate:   form.type === 'fixed' ? form.endDate   : undefined,
        duration:  durationMs,
        targeting: form.targeting[0],
        targetIds: form.targetIds || [],
        appearance: {
          backgroundColor: hsbToHex(bgColor),
          textColor:       hsbToHex(textColor),
          position:        form.position,
          customText:      form.customText,
        },
      };

      if (isEditing) {
        await updateTimer(id, payload);
        shopify.toast.show('Timer updated successfully');
        navigate('/');
      } else {
        await createTimer(payload);
        shopify.toast.show('Timer created successfully');
        navigate('/');
      }
    } catch (err) {
      setBanner({
        type:    'critical',
        message: err.response?.data?.error || 'Failed to save timer. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  }, [form, bgColor, textColor, id, isEditing, navigate, shopify]);

  // ── Loading state (when fetching existing timer) ───────────────────────────
  if (fetching) {
    return (
      <Page title="Loading...">
        <Box padding="800">
          <InlineStack align="center">
            <Spinner size="large" />
          </InlineStack>
        </Box>
      </Page>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Page
      title={isEditing ? 'Edit timer' : 'Create timer'}
      backAction={{ content: 'Timers', onAction: () => navigate('/') }}
      primaryAction={{
        content:  isEditing ? 'Save changes' : 'Create timer',
        loading,
        onAction: handleSubmit,
      }}
      secondaryActions={[{
        content:  'Cancel',
        onAction: () => navigate('/'),
      }]}
    >
      <Layout>

        {/* Success / error banner */}
        {banner && (
          <Layout.Section>
            <Banner
              tone={banner.type}
              onDismiss={() => setBanner(null)}
            >
              <p>{banner.message}</p>
            </Banner>
          </Layout.Section>
        )}

        {/* ── Section 1: Basic info ─────────────────────────────────────── */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">Timer details</Text>

              <FormLayout>
                {/* Timer name */}
                <TextField
                  label="Timer name"
                  value={form.name}
                  onChange={setField('name')}
                  error={errors.name}
                  placeholder="e.g. Summer Sale Countdown"
                  helpText="Internal name — customers won't see this."
                  autoComplete="off"
                />

                {/* Timer type: Fixed vs Evergreen */}
                <Select
                  label="Timer type"
                  options={[
                    { label: 'Fixed date timer — same countdown for all visitors', value: 'fixed' },
                    { label: 'Evergreen timer — resets per visitor session', value: 'evergreen' },
                  ]}
                  value={form.type}
                  onChange={setField('type')}
                  helpText={
                    form.type === 'fixed'
                      ? 'All shoppers see the same time remaining. Good for actual sale end dates.'
                      : 'Each shopper gets their own countdown that starts when they visit. Good for creating ongoing urgency.'
                  }
                />
              </FormLayout>
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* ── Section 2: Timing (changes based on timer type) ───────────── */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                {form.type === 'fixed' ? 'Sale dates' : 'Timer duration'}
              </Text>

              <FormLayout>
                {form.type === 'fixed' ? (
                  /* Fixed timer: date range pickers */
                  <>
                    <TextField
                      label="Start date and time"
                      type="datetime-local"
                      value={form.startDate}
                      onChange={setField('startDate')}
                      error={errors.startDate}
                      helpText="When the timer becomes visible on product pages."
                    />
                    <TextField
                      label="End date and time"
                      type="datetime-local"
                      value={form.endDate}
                      onChange={setField('endDate')}
                      error={errors.endDate}
                      helpText="When the timer disappears and the promotion ends."
                    />
                  </>
                ) : (
                  /* Evergreen timer: duration in hours + minutes */
                  <>
                    <Text as="p" tone="subdued">
                      How long should each visitor's countdown last?
                    </Text>
                    <FormLayout.Group>
                      <TextField
                        label="Hours"
                        type="number"
                        value={form.durationHours}
                        onChange={setField('durationHours')}
                        min="0"
                        max="72"
                        autoComplete="off"
                      />
                      <TextField
                        label="Minutes"
                        type="number"
                        value={form.durationMinutes}
                        onChange={setField('durationMinutes')}
                        min="0"
                        max="59"
                        autoComplete="off"
                      />
                    </FormLayout.Group>
                    {errors.duration && (
                      <Text tone="critical" as="p">{errors.duration}</Text>
                    )}
                  </>
                )}
              </FormLayout>
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* ── Section 3: Targeting ──────────────────────────────────────── */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">Which products show this timer?</Text>

              <ChoiceList
                title="Apply to"
                titleHidden
                choices={[
                  {
                    label:      'All products',
                    value:      'all',
                    helpText:   'The timer appears on every product page in your store.',
                  },
                  {
                    label:      'Specific products',
                    value:      'products',
                    helpText:   'Choose individual products to show this timer on.',
                  },
                  {
                    label:      'Specific collections',
                    value:      'collections',
                    helpText:   'Show the timer on all products within chosen collections.',
                  },
                ]}
                selected={form.targeting}
                onChange={setField('targeting')}
              />

              {/* Resource Picker Button */}
              {form.targeting[0] !== 'all' && (
                <BlockStack gap="200">
                  <InlineStack align="space-between">
                    <Text as="p" fontWeight="medium">
                      {form.targetIds.length} {form.targeting[0]} selected
                    </Text>
                    <Button onClick={openResourcePicker}>
                      Select {form.targeting[0]}
                    </Button>
                  </InlineStack>
                  {errors.targeting && (
                    <Text tone="critical" as="p">{errors.targeting}</Text>
                  )}
                </BlockStack>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* ── Section 4: Appearance ─────────────────────────────────────── */}
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">Appearance</Text>

              <FormLayout>
                {/* Custom message text */}
                <TextField
                  label="Timer message"
                  value={form.customText}
                  onChange={setField('customText')}
                  placeholder="Offer ends in:"
                  helpText="Text shown above the countdown numbers. Keep it short."
                  maxLength={100}
                  showCharacterCount
                  autoComplete="off"
                />

                {/* Position on product page */}
                <Select
                  label="Position on product page"
                  options={[
                    { label: 'Above product title',   value: 'above-title'  },
                    { label: 'Below product title',   value: 'below-title'  },
                    { label: 'Above add to cart',     value: 'above-button' },
                    { label: 'Below add to cart',     value: 'below-button' },
                  ]}
                  value={form.position}
                  onChange={setField('position')}
                />
              </FormLayout>

              <Divider />

              {/* Color pickers — side by side */}
              <FormLayout>
                <FormLayout.Group>
                  <BlockStack gap="200">
                    <Text as="p" fontWeight="medium">Background color</Text>
                    <ColorPicker
                      onChange={setBgColor}
                      color={bgColor}
                      fullWidth
                    />
                    <Text as="p" tone="subdued" variant="bodySm">
                      Current: {hsbToHex(bgColor)}
                    </Text>
                  </BlockStack>

                  <BlockStack gap="200">
                    <Text as="p" fontWeight="medium">Text color</Text>
                    <ColorPicker
                      onChange={setTextColor}
                      color={textColor}
                      fullWidth
                    />
                    <Text as="p" tone="subdued" variant="bodySm">
                      Current: {hsbToHex(textColor)}
                    </Text>
                  </BlockStack>
                </FormLayout.Group>
              </FormLayout>

              <Divider />

              {/* Live preview of how the timer will look */}
              <BlockStack gap="200">
                <Text as="p" fontWeight="medium">Preview</Text>
                <Box
                  padding="400"
                  borderRadius="200"
                  background="bg-surface-secondary"
                >
                  <div
                    style={{
                      backgroundColor: hsbToHex(bgColor),
                      color:           hsbToHex(textColor),
                      padding:         '12px 16px',
                      borderRadius:    '6px',
                      textAlign:       'center',
                      fontFamily:      'sans-serif',
                    }}
                  >
                    <div style={{ fontSize: '13px', marginBottom: '6px' }}>
                      {form.customText || 'Offer ends in:'}
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: 'bold', letterSpacing: '2px' }}>
                      02 : 34 : 59
                    </div>
                    <div style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>
                      HH &nbsp;&nbsp; MM &nbsp;&nbsp; SS
                    </div>
                  </div>
                </Box>
              </BlockStack>

            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Bottom save button (duplicate of top, easier UX on long forms) */}
        <Layout.Section>
          <InlineStack align="end" gap="300">
            <Button onClick={() => navigate('/')}>Cancel</Button>
            <Button variant="primary" loading={loading} onClick={handleSubmit}>
              {isEditing ? 'Save changes' : 'Create timer'}
            </Button>
          </InlineStack>
        </Layout.Section>

      </Layout>
    </Page>
  );
}