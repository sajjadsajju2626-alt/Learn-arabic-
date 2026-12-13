import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signOut,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  setLogLevel,
  type DocumentData,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { LeaderboardEntry, UserState } from '../types/learning';
import {
  isValidLeaderboardIdentity,
  isValidRealLearnerName,
} from './learningEngine';

// User's Firebase project configuration (learn-arabic-8ac72)
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyC3bD97EJEeWLnDuaE56UTHVo8RPB5hZyY',
  authDomain: 'learn-arabic-8ac72.firebaseapp.com',
  projectId: 'learn-arabic-8ac72',
  storageBucket: 'learn-arabic-8ac72.firebasestorage.app',
  messagingSenderId: '194181738236',
  appId: '1:194181738236:web:a74043a43744262f74b179',
  measurementId: 'G-V96YX6QP5C',
};

const USERS_COLLECTION = 'users';

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let authPromise: Promise<string | null> | null = null;
let authVerified = false;

function isBrowserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

function initFirebaseServices(): { auth: Auth; db: Firestore } | null {
  if (typeof window === 'undefined' || !isBrowserOnline()) return null;
  try {
    setLogLevel('silent');
    if (!cachedApp) {
      cachedApp = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);
    }
    if (!cachedAuth) {
      cachedAuth = getAuth(cachedApp);
    }
    if (!cachedDb) {
      try {
        cachedDb = initializeFirestore(cachedApp, {
          experimentalAutoDetectLongPolling: true,
        });
      } catch {
        cachedDb = getFirestore(cachedApp);
      }
    }
    return { auth: cachedAuth, db: cachedDb };
  } catch {
    return null;
  }
}

async function verifyAuthToken(auth: Auth, user: FirebaseUser | null): Promise<boolean> {
  if (!user) return false;
  try {
    await user.getIdToken();
    return true;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    if (
      code === 'auth/user-token-expired' ||
      code === 'auth/invalid-user-token' ||
      code === 'auth/user-disabled'
    ) {
      try {
        await signOut(auth);
      } catch {
        // Ignore sign-out errors while offline
      }
    }
    return false;
  }
}

export async function ensureFirebaseLearnerAuth(): Promise<string | null> {
  if (!isBrowserOnline()) {
    authVerified = false;
    return null;
  }

  const services = initFirebaseServices();
  if (!services) {
    authVerified = false;
    return null;
  }
  const { auth } = services;

  if (auth.currentUser?.uid && authVerified) {
    return auth.currentUser.uid;
  }

  if (!authPromise) {
    authPromise = new Promise<string | null>((resolve) => {
      let settled = false;
      const finish = (uid: string | null) => {
        if (settled) return;
        settled = true;
        authVerified = Boolean(uid);
        resolve(uid);
      };

      const timer = window.setTimeout(() => finish(null), 5000);

      const unsub = onAuthStateChanged(
        auth,
        async (fbUser) => {
          unsub();
          window.clearTimeout(timer);
          if (fbUser?.uid) {
            const ok = await verifyAuthToken(auth, fbUser);
            if (ok) {
              finish(fbUser.uid);
              return;
            }
            if (!auth.currentUser) {
              try {
                const cred = await signInAnonymously(auth);
                const freshOk = await verifyAuthToken(auth, cred.user);
                finish(freshOk ? (cred.user?.uid ?? null) : null);
                return;
              } catch {
                finish(null);
                return;
              }
            }
            finish(null);
            return;
          }
          try {
            const cred = await signInAnonymously(auth);
            const ok = await verifyAuthToken(auth, cred.user);
            finish(ok ? (cred.user?.uid ?? null) : null);
          } catch {
            finish(null);
          }
        },
        () => {
          unsub();
          window.clearTimeout(timer);
          finish(null);
        }
      );
    }).finally(() => {
      authPromise = null;
    });
  }

  return authPromise;
}

export function getCanonicalLearnerDocId(user: Pick<UserState, 'uid' | 'deviceId' | 'id'>): string | null {
  if (isValidLeaderboardIdentity(user.uid)) return String(user.uid).trim();
  if (isValidLeaderboardIdentity(user.deviceId)) return String(user.deviceId).trim();
  if (isValidLeaderboardIdentity(user.id)) return String(user.id).trim();
  return null;
}

function mapDocToLeaderboardEntry(docId: string, data: DocumentData): LeaderboardEntry {
  const completedLessons = Array.isArray(data.completedLessons) ? data.completedLessons : [];
  const rawLessonsCount = Number(data.lessonsCount);
  const lessonsCount = Number.isFinite(rawLessonsCount)
    ? Math.max(0, Math.floor(rawLessonsCount))
    : completedLessons.length;

  const rawXp = Number(data.xp);
  const xp = Number.isFinite(rawXp) ? rawXp : -1;

  const rawStreak = Number(data.streak);
  const streak = Number.isFinite(rawStreak) && rawStreak > 0 ? Math.floor(rawStreak) : 1;

  return {
    id: docId,
    uid: typeof data.uid === 'string' && data.uid.trim() ? data.uid.trim() : docId,
    ...(typeof data.deviceId === 'string' && data.deviceId.trim()
      ? { deviceId: data.deviceId.trim() }
      : {}),
    name: typeof data.name === 'string' ? data.name.trim() : '',
    avatar: typeof data.avatar === 'string' && data.avatar.trim() ? data.avatar.trim() : '🧑',
    xp,
    streak,
    lessonsCount,
    ...(typeof data.lastActive === 'string' && data.lastActive
      ? { lastActive: data.lastActive }
      : typeof data.updatedAt === 'string' && data.updatedAt
        ? { lastActive: data.updatedAt }
        : {}),
    isCurrentUser: false,
  };
}

export async function fetchCloudLearnerDoc(docId: string): Promise<Partial<UserState> | null> {
  if (!isBrowserOnline() || !authVerified) return null;
  const services = initFirebaseServices();
  if (!services || !isValidLeaderboardIdentity(docId)) return null;
  try {
    const snap = await getDoc(doc(services.db, USERS_COLLECTION, docId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: docId,
      ...(typeof data.deviceId === 'string' ? { deviceId: data.deviceId } : {}),
      ...(isValidRealLearnerName(data.name) ? { name: String(data.name).trim() } : {}),
      ...(typeof data.avatar === 'string' && data.avatar.trim() ? { avatar: data.avatar.trim() } : {}),
      xp: Number.isFinite(Number(data.xp)) ? Math.max(0, Math.floor(Number(data.xp))) : 0,
      streak: Number.isFinite(Number(data.streak)) ? Math.max(1, Math.floor(Number(data.streak))) : 1,
      completedLessons: Array.isArray(data.completedLessons) ? data.completedLessons : [],
      legendaryLessons: Array.isArray(data.legendaryLessons) ? data.legendaryLessons : [],
    };
  } catch {
    return null;
  }
}

/**
 * Syncs a real learner's profile and progress to Firestore using a single deterministic
 * document key (`setDoc` with `{ merge: true }`). Never writes anonymous/placeholder names.
 */
export async function syncLearnerProfileToFirestore(user: UserState): Promise<boolean> {
  if (!isValidRealLearnerName(user.name) || !isBrowserOnline()) {
    return false;
  }

  const services = initFirebaseServices();
  if (!services) return false;

  const authUid = await ensureFirebaseLearnerAuth();
  if (!authUid || !authVerified) return false;

  const docId = getCanonicalLearnerDocId({
    uid: authUid,
    deviceId: user.deviceId,
    id: user.id,
  });

  if (!docId) return false;

  const nowIso = new Date().toISOString();
  const payload = {
    uid: docId,
    ...(isValidLeaderboardIdentity(user.deviceId) ? { deviceId: String(user.deviceId).trim() } : {}),
    name: user.name.trim().replace(/\s+/g, ' '),
    avatar: user.avatar || '🧕',
    xp: Math.max(0, Math.floor(Number(user.xp) || 0)),
    streak: Math.max(1, Math.floor(Number(user.streak) || 1)),
    hearts: Number.isFinite(Number(user.hearts)) ? Number(user.hearts) : 5,
    lessonsCount: Array.isArray(user.completedLessons) ? user.completedLessons.length : 0,
    completedLessons: Array.isArray(user.completedLessons) ? user.completedLessons : [],
    legendaryLessons: Array.isArray(user.legendaryLessons) ? user.legendaryLessons : [],
    currentUnitId: user.currentUnitId || 'u1',
    activeTab: user.activeTab || 'path',
    lastActiveDate: user.lastActiveDate || new Date().toDateString(),
    lastActive: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(services.db, USERS_COLLECTION, docId), payload, { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function fetchLiveLeaderboardOnce(): Promise<LeaderboardEntry[]> {
  if (!isBrowserOnline()) return [];
  const services = initFirebaseServices();
  if (!services) return [];
  const authUid = await ensureFirebaseLearnerAuth();
  if (!authUid || !authVerified) return [];

  try {
    const q = query(collection(services.db, USERS_COLLECTION), orderBy('xp', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToLeaderboardEntry(d.id, d.data()));
  } catch {
    try {
      const snap = await getDocs(collection(services.db, USERS_COLLECTION));
      return snap.docs.map((d) => mapDocToLeaderboardEntry(d.id, d.data()));
    } catch {
      return [];
    }
  }
}

export function subscribeLiveLeaderboard(
  onUpdate: (entries: LeaderboardEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (typeof window === 'undefined') {
    onUpdate([]);
    return () => {};
  }

  let activeUnsub: Unsubscribe | null = null;
  let cancelled = false;

  const attachListener = async () => {
    if (cancelled || activeUnsub) return;
    if (!isBrowserOnline()) {
      onError?.(new Error('offline'));
      return;
    }
    const services = initFirebaseServices();
    if (!services) {
      onError?.(new Error('firebase_unavailable'));
      return;
    }

    const authUid = await ensureFirebaseLearnerAuth();
    if (cancelled || activeUnsub) return;
    if (!authUid || !authVerified) {
      onError?.(new Error('auth_offline'));
      return;
    }

    const attachFallback = () => {
      if (cancelled || activeUnsub) return;
      activeUnsub = onSnapshot(
        collection(services.db, USERS_COLLECTION),
        (snap) => {
          if (cancelled) return;
          onUpdate(snap.docs.map((d) => mapDocToLeaderboardEntry(d.id, d.data())));
        },
        (err) => {
          if (activeUnsub) {
            activeUnsub();
            activeUnsub = null;
          }
          if (!cancelled) onError?.(err);
        }
      );
    };

    try {
      const q = query(collection(services.db, USERS_COLLECTION), orderBy('xp', 'desc'));
      activeUnsub = onSnapshot(
        q,
        (snap) => {
          if (cancelled) return;
          onUpdate(snap.docs.map((d) => mapDocToLeaderboardEntry(d.id, d.data())));
        },
        () => {
          if (activeUnsub) {
            activeUnsub();
            activeUnsub = null;
          }
          attachFallback();
        }
      );
    } catch {
      attachFallback();
    }
  };

  const handleOnline = () => {
    void attachListener();
  };

  window.addEventListener('online', handleOnline);
  void attachListener();

  return () => {
    cancelled = true;
    window.removeEventListener('online', handleOnline);
    if (activeUnsub) {
      activeUnsub();
      activeUnsub = null;
    }
  };
}
