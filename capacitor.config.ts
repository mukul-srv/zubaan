import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'in.zubaan.app',
  appName: 'Zubaan',
  webDir: 'dist',
  backgroundColor: '#2b2f7a',
  android: {
    backgroundColor: '#2b2f7a',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      style: 'DARK',
      initialViewportFitValueHint: 'cover',
    },
  },
  ios: {
    backgroundColor: '#2b2f7a',
  },
}

export default config
