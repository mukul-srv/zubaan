import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'in.zubaan.app',
  appName: 'Zubaan',
  webDir: 'dist',
  backgroundColor: '#ece9e0',
  android: {
    backgroundColor: '#ece9e0',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      style: 'DARK',
      initialViewportFitValueHint: 'cover',
    },
  },
  ios: {
    backgroundColor: '#ece9e0',
  },
}

export default config
