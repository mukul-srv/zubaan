import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'in.zubaan.app',
  appName: 'Zubaan',
  webDir: 'dist',
  backgroundColor: '#0f172a',
  android: {
    backgroundColor: '#0f172a',
  },
  ios: {
    backgroundColor: '#0f172a',
    contentInset: 'always',
  },
}

export default config
