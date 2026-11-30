import { useEffect, useMemo, useState } from 'react';
import {
  FirebaseStorage,
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { configuredStorageBucket, storage } from './firebase';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const imageUrlCache = new Map<string, Promise<string>>();
const resolvedUrlCache = new Map<string, string>();
const cacheListeners = new Set<() => void>();

function notifyImageCacheListeners(): void {
  cacheListeners.forEach((listener) => listener());
}

export interface UploadedProductImage {
  path: string;
  url: string;
}

function requireStorage(): FirebaseStorage {
  if (!storage || !configuredStorageBucket) {
    throw new Error(
      'Firebase Storage is not configured. Ensure VITE_FIREBASE_STORAGE_BUCKET is set and Storage is enabled in Firebase Console.'
    );
  }
  return storage;
}

/**
 * Checks whether an image reference is already a resolved external, data, or blob URL.
 */
export function isDirectImageUrl(pathOrUrl: string): boolean {
  return /^(https?:\/\/|data:|blob:)/i.test(pathOrUrl.trim());
}

/**
 * Converts a catalog path (e.g. `/assets/products/tesamorelin.png`) into a
 * Firebase Storage object path (`assets/products/tesamorelin.png`).
 */
export function normalizeStoragePath(imagePath: string): string {
  const trimmed = imagePath.trim();
  if (trimmed.startsWith('gs://')) {
    const slashIndex = trimmed.indexOf('/', 5);
    return slashIndex === -1 ? '' : trimmed.slice(slashIndex + 1);
  }
  return trimmed.replace(/^\/+/, '');
}

/**
 * Returns a synchronously cached Storage URL if already resolved.
 */
export function getCachedProductImageUrl(imagePath: string): string | undefined {
  const trimmed = imagePath.trim();
  if (!trimmed) return '';
  if (isDirectImageUrl(trimmed)) return trimmed;
  return resolvedUrlCache.get(trimmed);
}

/**
 * Clears cached download URLs for a single path or for all cached product images.
 */
export function clearProductImageCache(imagePath?: string): void {
  if (!imagePath) {
    imageUrlCache.clear();
    resolvedUrlCache.clear();
    notifyImageCacheListeners();
    return;
  }
  const normalized = normalizeStoragePath(imagePath);
  imageUrlCache.delete(imagePath);
  imageUrlCache.delete(normalized);
  imageUrlCache.delete(`/${normalized}`);
  resolvedUrlCache.delete(imagePath);
  resolvedUrlCache.delete(normalized);
  resolvedUrlCache.delete(`/${normalized}`);
  notifyImageCacheListeners();
}

/**
 * Resolves a product image path from `products.js` via Firebase Storage `getDownloadURL`.
 * Falls back gracefully to the catalog path if Firebase Storage is unavailable
 * or the object has not yet been uploaded to the bucket.
 */
export function getProductImageUrl(imagePath: string): Promise<string> {
  const trimmed = imagePath.trim();
  if (!trimmed) {
    return Promise.resolve('');
  }

  if (isDirectImageUrl(trimmed)) {
    return Promise.resolve(trimmed);
  }

  const alreadyResolved = resolvedUrlCache.get(trimmed);
  if (alreadyResolved) {
    return Promise.resolve(alreadyResolved);
  }

  const cached = imageUrlCache.get(trimmed);
  if (cached) {
    return cached;
  }

  const objectPath = normalizeStoragePath(trimmed);
  if (!storage || !objectPath) {
    resolvedUrlCache.set(trimmed, trimmed);
    return Promise.resolve(trimmed);
  }

  const activeStorage = storage;
  const lookupPromise = getDownloadURL(ref(activeStorage, objectPath))
    .catch(() => trimmed)
    .then((resolvedUrl) => {
      resolvedUrlCache.set(trimmed, resolvedUrl);
      return resolvedUrl;
    });

  imageUrlCache.set(trimmed, lookupPromise);
  return lookupPromise;
}

/**
 * Resolves a batch of product image paths concurrently via Firebase Storage,
 * returning a map keyed by each original path.
 */
export async function getProductImageUrls(
  imagePaths: string[]
): Promise<Record<string, string>> {
  const uniquePaths = Array.from(new Set(imagePaths.filter((p) => Boolean(p && p.trim()))));
  const entries = await Promise.all(
    uniquePaths.map(async (path) => [path, await getProductImageUrl(path)] as const)
  );
  return Object.fromEntries(entries);
}

/**
 * React hook for consuming product image URLs from Firebase Storage.
 * Immediately supplies synchronously cached URLs and fetches any unresolved paths.
 */
export function useProductImageUrls(imagePaths: string[]): {
  urls: Record<string, string>;
  isLoading: boolean;
} {
  const pathKey = useMemo(() => {
    const unique = Array.from(
      new Set(imagePaths.map((p) => p.trim()).filter((p) => p.length > 0))
    );
    return unique.join('|');
  }, [imagePaths]);

  const uniquePaths = useMemo(
    () => (pathKey ? pathKey.split('|') : []),
    [pathKey]
  );

  const [cacheVersion, setCacheVersion] = useState(0);

  useEffect(() => {
    const handleCacheUpdate = () => setCacheVersion((v) => v + 1);
    cacheListeners.add(handleCacheUpdate);
    return () => {
      cacheListeners.delete(handleCacheUpdate);
    };
  }, []);

  const [urls, setUrls] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const path of uniquePaths) {
      const cached = getCachedProductImageUrl(path);
      if (cached !== undefined) {
        initial[path] = cached;
      }
    }
    return initial;
  });

  const [isLoading, setIsLoading] = useState<boolean>(() =>
    uniquePaths.some((path) => getCachedProductImageUrl(path) === undefined)
  );

  useEffect(() => {
    let isCancelled = false;
    const immediate: Record<string, string> = {};
    const pending: string[] = [];

    for (const path of uniquePaths) {
      const cached = getCachedProductImageUrl(path);
      if (cached !== undefined) {
        immediate[path] = cached;
      } else {
        pending.push(path);
      }
    }

    setUrls((prev) => {
      const next = { ...prev, ...immediate };
      for (const key of Object.keys(next)) {
        if (uniquePaths.includes(key) && getCachedProductImageUrl(key) === undefined) {
          delete next[key];
        }
      }
      return next;
    });

    if (pending.length === 0) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    getProductImageUrls(pending)
      .then((resolved) => {
        if (!isCancelled) {
          setUrls((prev) => ({ ...prev, ...resolved }));
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [uniquePaths, cacheVersion]);

  const combinedUrls = useMemo(() => {
    const merged: Record<string, string> = { ...urls };
    for (const path of uniquePaths) {
      if (merged[path] === undefined) {
        const cached = getCachedProductImageUrl(path);
        if (cached !== undefined) {
          merged[path] = cached;
        }
      }
    }
    return merged;
  }, [urls, uniquePaths]);

  return { urls: combinedUrls, isLoading };
}

/**
 * Uploads a product image file to Firebase Storage and returns its storage path
 * and persistent download URL.
 */
export async function uploadProductImage(
  file: File,
  targetPath?: string,
  onProgress?: (percent: number) => void
): Promise<UploadedProductImage> {
  const activeStorage = requireStorage();

  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (PNG, JPEG, WebP, GIF, AVIF) can be uploaded.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image file exceeds the 10 MB maximum upload limit.');
  }

  const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = targetPath
    ? normalizeStoragePath(targetPath)
    : `assets/products/${Date.now()}_${sanitizedFileName}`;

  if (!objectPath) {
    throw new Error('A valid target storage path is required.');
  }

  const storageRef = ref(activeStorage, objectPath);
  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
    cacheControl: 'public,max-age=3600',
  });

  const downloadUrl = await new Promise<string>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => reject(error),
      () => {
        getDownloadURL(uploadTask.snapshot.ref).then(resolve).catch(reject);
      }
    );
  });

  const resolvedPromise = Promise.resolve(downloadUrl);
  imageUrlCache.set(objectPath, resolvedPromise);
  imageUrlCache.set(`/${objectPath}`, resolvedPromise);
  resolvedUrlCache.set(objectPath, downloadUrl);
  resolvedUrlCache.set(`/${objectPath}`, downloadUrl);
  notifyImageCacheListeners();

  return {
    path: objectPath,
    url: downloadUrl,
  };
}

/**
 * Deletes a product image object from Firebase Storage and invalidates its cached URL.
 */
export async function deleteProductImage(imagePath: string): Promise<void> {
  const activeStorage = requireStorage();
  const objectPath = normalizeStoragePath(imagePath);
  if (!objectPath) {
    throw new Error('A valid storage path is required to delete an image.');
  }

  await deleteObject(ref(activeStorage, objectPath));
  clearProductImageCache(imagePath);
}

export interface StorageAvailabilityStatus {
  available: boolean;
  statusCode?: number;
  reason?: string;
}

/**
 * Determines whether a resolved URL points to an active Firebase Storage download URL.
 */
export function isFirebaseStorageUrl(url: string | undefined): boolean {
  if (!url) return false;
  return /firebasestorage\.googleapis\.com|storage\.googleapis\.com/i.test(url);
}

/**
 * Performs a lightweight read-only check against the configured Firebase Storage
 * bucket endpoint so the admin UI never pretends uploads work if Storage has not
 * been enabled in Firebase Console.
 */
export async function checkStorageBucketAvailable(): Promise<StorageAvailabilityStatus> {
  if (!storage || !configuredStorageBucket) {
    return {
      available: false,
      reason:
        'Firebase Storage is not configured. Ensure VITE_FIREBASE_STORAGE_BUCKET is set.',
    };
  }

  try {
    const bucket = encodeURIComponent(configuredStorageBucket);
    const response = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${bucket}/o?maxResults=1`,
      { method: 'GET' }
    );

    if (response.status === 404) {
      return {
        available: false,
        statusCode: 404,
        reason: `Firebase Storage is not enabled on this project yet (bucket "${configuredStorageBucket}" returned HTTP 404 Not Found). Enable Firebase Storage and publish Storage security rules in Firebase Console before uploading.`,
      };
    }

    // 200 (public list) or 401/403 (bucket exists, list restricted by Storage rules)
    return {
      available: true,
      statusCode: response.status,
    };
  } catch {
    return {
      available: false,
      reason:
        'Unable to reach Firebase Storage right now. Verify your network connection and Firebase Storage setup.',
    };
  }
}

export const isStorageConfigured = Boolean(storage && configuredStorageBucket);
