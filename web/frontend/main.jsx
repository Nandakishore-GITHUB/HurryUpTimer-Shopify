import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppProvider, Spinner, Box, InlineStack } from '@shopify/polaris';
import enTranslations from '@shopify/polaris/locales/en.json';
import App from './App';
import '@shopify/polaris/build/esm/styles.css';

function Boot() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.shopify) {
      setReady(true);
      return;
    }
    const t = setInterval(() => {
      if (typeof window !== 'undefined' && window.shopify) {
        clearInterval(t);
        setReady(true);
      }
    }, 16);
    const timeout = setTimeout(() => {
      clearInterval(t);
      setReady(true);
    }, 5000);
    return () => {
      clearInterval(t);
      clearTimeout(timeout);
    };
  }, []);

  return (
    <AppProvider i18n={enTranslations}>
      {ready ? (
        <BrowserRouter>
          <App />
        </BrowserRouter>
      ) : (
        <Box padding="800">
          <InlineStack align="center" blockAlign="center">
            <Spinner accessibilityLabel="Loading app" size="large" />
          </InlineStack>
        </Box>
      )}
    </AppProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Boot />
  </React.StrictMode>
);
