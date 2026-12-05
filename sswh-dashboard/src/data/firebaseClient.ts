import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getDatabase } from 'firebase/database'
import type { Auth } from 'firebase/auth'
import type { Database } from 'firebase/database'

interface FirebaseServices {
  auth: Auth
  db: Database
}

let services: FirebaseServices | undefined

export function getFirebaseServices(): FirebaseServices {
  if (services) return services

  const required = (name: string, value: string | undefined): string => {
    if (!value?.trim()) {
      throw new Error(
        `Missing Firebase configuration: ${name}. Check the values in .env.`,
      )
    }
    return value.trim()
  }
  const apiKey = required(
    'VITE_FIREBASE_API_KEY',
    import.meta.env.VITE_FIREBASE_API_KEY,
  )
  const authDomain = required(
    'VITE_FIREBASE_AUTH_DOMAIN',
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  )
  const databaseURL = required(
    'VITE_FIREBASE_DATABASE_URL',
    import.meta.env.VITE_FIREBASE_DATABASE_URL,
  )
  const projectId = required(
    'VITE_FIREBASE_PROJECT_ID',
    import.meta.env.VITE_FIREBASE_PROJECT_ID,
  )
  const appId = required(
    'VITE_FIREBASE_APP_ID',
    import.meta.env.VITE_FIREBASE_APP_ID,
  )

  const config = { apiKey, authDomain, databaseURL, projectId, appId }
  const app = getApps().length > 0 ? getApp() : initializeApp(config)
  services = {
    auth: getAuth(app),
    db: getDatabase(app, config.databaseURL),
  }
  return services
}
