import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'in.zubaan.app',
  appName: 'Zubaan',
  webDir: 'dist',
  backgroundColor: '#F6F0E4',
  android: {
    backgroundColor: '#F6F0E4',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      style: 'LIGHT',
      initialViewportFitValueHint: 'cover',
    },
  },
  ios: {
    backgroundColor: '#F6F0E4',
  },
}

export default config
