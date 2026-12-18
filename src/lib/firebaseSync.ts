import { initializeApp, getApps } from 'firebase/app'
import { getAuth, signInAnonymously } from 'firebase/auth'
import { doc, getDoc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore'
import type { ResumeProfile, TrackedApplication } from '../types'

const firebaseConfig = {
  apiKey: 'AIzaSyDEaDp4oAgKvNxHhhV2gY3HYdYqSn_EmEk',
  authDomain: 'arvind-web-tools-2026.firebaseapp.com',
  projectId: 'arvind-web-tools-2026',
  storageBucket: 'arvind-web-tools-2026.firebasestorage.app',
  messagingSenderId: '402150801135',
  appId: '1:402150801135:web:5e368189c889954815e51a',
  measurementId: 'G-CXVSSPM4N5',
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}

export function trackAnalyticsEvent(name: string, params: Record<string, unknown> = {}): void {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', name, params)
  }
}

export interface CloudJobHunterState {
  profile?: ResumeProfile
  applications?: TrackedApplication[]
}

let cachedUid: string | null = null
let authDisabled = false

function getFirebaseClients() {
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig)
  return {
    auth: getAuth(app),
    db: getFirestore(app),
  }
}

async function ensureUid(): Promise<string | null> {
  if (authDisabled) return null
  if (cachedUid) return cachedUid
  try {
    const { auth } = getFirebaseClients()
    if (auth.currentUser?.uid) {
      cachedUid = auth.currentUser.uid
      return cachedUid
    }
    const cred = await signInAnonymously(auth)
    cachedUid = cred.user.uid
    return cachedUid
  } catch {
    authDisabled = true
    return null
  }
}

export async function loadCloudState(): Promise<CloudJobHunterState | null> {
  const uid = await ensureUid()
  if (!uid) return null
  try {
    const { db } = getFirebaseClients()
    const snap = await getDoc(doc(db, 'users', uid, 'jobHunter', 'state'))
    if (!snap.exists()) return null
    return snap.data() as CloudJobHunterState
  } catch {
    return null
  }
}

export async function saveCloudState(state: CloudJobHunterState): Promise<boolean> {
  const uid = await ensureUid()
  if (!uid) return false
  try {
    const { db } = getFirebaseClients()
    await setDoc(
      doc(db, 'users', uid, 'jobHunter', 'state'),
      {
        ...state,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )
    return true
  } catch {
    return false
  }
}
