import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import 'katex/dist/katex.min.css';
import 'highlight.js/styles/github-dark.min.css';
import ErrorBoundary from './components/layout/ErrorBoundary.jsx';
import { SettingsProvider } from './context/SettingsContext.jsx';
import { SecurityProvider } from './context/SecurityContext.jsx';
import { DeviceProvider } from './context/DeviceContext.jsx';
import { ModelProvider } from './context/ModelContext.jsx';
import { ChatProvider } from './context/ChatContext.jsx';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <SettingsProvider>
        <SecurityProvider>
          <DeviceProvider>
            <ModelProvider>
              <ChatProvider>
                <App />
              </ChatProvider>
            </ModelProvider>
          </DeviceProvider>
        </SecurityProvider>
      </SettingsProvider>
    </ErrorBoundary>
  </StrictMode>,
);
