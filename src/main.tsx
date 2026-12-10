import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { installMobileViewportGuards } from './utils/mobileViewport';
import { isCapacitorNativeRuntime } from './utils/mobilePermissions';
import { installCrashReporter } from './utils/crashReporter';
import { markAppBootStart } from './utils/appMetrics';
import './styles/motion.css';

markAppBootStart();
installMobileViewportGuards();
installCrashReporter();

if (
  !isCapacitorNativeRuntime() &&
  typeof window !== 'undefined' &&
  window.location.protocol !== 'capacitor:'
) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
