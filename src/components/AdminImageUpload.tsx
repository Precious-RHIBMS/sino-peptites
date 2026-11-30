import { ChangeEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  HardDrive,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  StorageAvailabilityStatus,
  UploadedProductImage,
  checkStorageBucketAvailable,
  deleteProductImage,
  getProductImageUrl,
  isFirebaseStorageUrl,
  isStorageConfigured,
  normalizeStoragePath,
  uploadProductImage,
  useProductImageUrls,
} from '../lib/storage';
import { PRODUCTS } from '../products.js';
import { Product } from '../types';

interface AdminImageUploadProps {
  defaultTargetPath?: string;
  productName?: string;
  lockTargetPath?: boolean;
  onUploadSuccess?: (uploaded: UploadedProductImage) => void;
  onDeleteSuccess?: (deletedPath: string) => void;
}

const ACCEPTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function mapStorageError(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes('storage/unauthorized')) {
      return 'Permission denied by Firebase Storage security rules. Ensure your Storage rules allow verified administrator uploads.';
    }
    if (msg.includes('storage/object-not-found')) {
      return 'No uploaded image exists at that Firebase Storage path yet.';
    }
    if (msg.includes('storage/bucket-not-found') || msg.includes('404')) {
      return 'Firebase Storage bucket is not initialized yet. Enable Firebase Storage in your Firebase Console first.';
    }
    if (msg.includes('storage/canceled')) {
      return 'Upload was canceled.';
    }
    return msg;
  }
  return 'An unexpected error occurred while accessing Firebase Storage.';
}

/**
 * Authorized administrator image upload panel for associating product photographs
 * with catalog items, previewing with preserved aspect ratio, verifying live Firebase
 * Storage availability, and uploading or removing stored assets.
 */
export function AdminImageUpload({
  defaultTargetPath,
  productName,
  lockTargetPath = false,
  onUploadSuccess,
  onDeleteSuccess,
}: AdminImageUploadProps) {
  const { user, isAdmin } = useAuth();
  const catalogProducts = PRODUCTS as Product[];
  const initialPath =
    defaultTargetPath || catalogProducts[0]?.image || '/assets/products/tesamorelin.png';

  const [targetPath, setTargetPath] = useState<string>(initialPath);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDimensions, setPreviewDimensions] = useState<{ width: number; height: number } | null>(
    null
  );
  const [currentStorageUrl, setCurrentStorageUrl] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [confirmRemove, setConfirmRemove] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [uploadedResult, setUploadedResult] = useState<UploadedProductImage | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const [isCheckingBucket, setIsCheckingBucket] = useState<boolean>(false);
  const [bucketStatus, setBucketStatus] = useState<StorageAvailabilityStatus | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const inputId = useId();
  const selectId = useId();

  const allProductPaths = useMemo(
    () => catalogProducts.map((p) => p.image).filter(Boolean),
    [catalogProducts]
  );
  const { urls: catalogImageUrls } = useProductImageUrls(allProductPaths);

  const runBucketCheck = useCallback(async () => {
    setIsCheckingBucket(true);
    try {
      const result = await checkStorageBucketAvailable();
      setBucketStatus(result);
    } finally {
      setIsCheckingBucket(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      void runBucketCheck();
    }
  }, [isAdmin, runBucketCheck]);

  useEffect(() => {
    if (defaultTargetPath) {
      setTargetPath(defaultTargetPath);
    }
  }, [defaultTargetPath]);

  // Keep local object URL clean across changes and unmount
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  // Load current image URL for the active target path
  useEffect(() => {
    let active = true;
    if (!targetPath) {
      setCurrentStorageUrl('');
      return;
    }
    getProductImageUrl(targetPath)
      .then((url) => {
        if (active) setCurrentStorageUrl(url);
      })
      .catch(() => {
        if (active) setCurrentStorageUrl('');
      });
    return () => {
      active = false;
    };
  }, [targetPath]);

  const clearSelectedPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setPreviewDimensions(null);
    setSelectedFile(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSelectTargetPath = (nextPath: string) => {
    setTargetPath(nextPath);
    setErrorMessage('');
    setStatusMessage('');
    setConfirmRemove(false);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMessage('');
    setStatusMessage('');
    setUploadedResult(null);
    setConfirmRemove(false);

    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_MIME_TYPES.includes(file.type) && !file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (PNG, JPEG, WebP, GIF, or AVIF).');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setErrorMessage('Selected image exceeds the 10 MB maximum file size.');
      e.target.value = '';
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    previewUrlRef.current = objectUrl;
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
    setPreviewDimensions(null);

    const probe = new Image();
    probe.onload = () => {
      if (previewUrlRef.current === objectUrl) {
        setPreviewDimensions({ width: probe.naturalWidth, height: probe.naturalHeight });
      }
    };
    probe.src = objectUrl;
  };

  const canAttemptUpload =
    isStorageConfigured && (bucketStatus === null ? true : bucketStatus.available);

  const handleUpload = async () => {
    if (!isAdmin) {
      setErrorMessage('Only a verified administrator can upload product images.');
      return;
    }
    if (!selectedFile) {
      setErrorMessage('Select an image file from your device before uploading.');
      return;
    }
    if (!isStorageConfigured || bucketStatus?.available === false) {
      setErrorMessage(
        bucketStatus?.reason ||
          'Firebase Storage is not configured or enabled on this project. Enable Storage in Firebase Console before uploading.'
      );
      return;
    }

    setErrorMessage('');
    setStatusMessage('');
    setUploadedResult(null);
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const result = await uploadProductImage(selectedFile, targetPath, (percent) => {
        setUploadProgress(percent);
      });
      setUploadedResult(result);
      setCurrentStorageUrl(result.url);
      setStatusMessage(`Uploaded and associated with product at ${result.path}.`);
      clearSelectedPreview();
      onUploadSuccess?.(result);
    } catch (err) {
      setErrorMessage(mapStorageError(err));
      void runBucketCheck();
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!isAdmin) {
      setErrorMessage('Only a verified administrator can remove product images.');
      return;
    }
    if (!isStorageConfigured || bucketStatus?.available === false) {
      setErrorMessage(
        bucketStatus?.reason || 'Firebase Storage is not configured or enabled.'
      );
      return;
    }

    setErrorMessage('');
    setStatusMessage('');
    setIsDeleting(true);

    try {
      const normalized = normalizeStoragePath(targetPath);
      await deleteProductImage(targetPath);
      setUploadedResult(null);
      setConfirmRemove(false);
      setStatusMessage(`Removed Firebase Storage image at ${normalized}. Falling back to local catalog asset.`);
      const refreshed = await getProductImageUrl(targetPath).catch(() => '');
      setCurrentStorageUrl(refreshed);
      onDeleteSuccess?.(normalized);
    } catch (err) {
      setErrorMessage(mapStorageError(err));
      setConfirmRemove(false);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!user || !isAdmin) {
    return (
      <div className="bg-[#050B14] border border-amber-500/30 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-200">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
        <div>
          <p className="font-semibold text-white">Administrator Authorization Required</p>
          <p className="mt-1 text-amber-200/90 leading-relaxed">
            Sign in with the verified administrator account to upload, preview, replace, or remove
            product images in Firebase Storage.
          </p>
        </div>
      </div>
    );
  }

  const activeProductMatch = catalogProducts.find(
    (p) => normalizeStoragePath(p.image) === normalizeStoragePath(targetPath)
  );
  const usingLiveStorage = isFirebaseStorageUrl(currentStorageUrl);

  return (
    <div className="bg-[#050B14] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#1E90FF]">
            Admin Storage Media
          </p>
          <h3 className="mt-0.5 text-sm sm:text-base font-serif font-bold text-white">
            {productName ? `Manage Image · ${productName}` : 'Associate & Upload Product Images'}
          </h3>
        </div>
        <span className="text-[11px] font-mono text-emerald-400 shrink-0">
          Verified Admin
        </span>
      </div>

      {/* Live Storage Bucket Readiness Indicator (never fakes availability) */}
      <div
        className={`p-3 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
          bucketStatus?.available
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
            : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2 min-w-0">
          <HardDrive className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            {isCheckingBucket ? (
              <span>Checking Firebase Storage bucket availability...</span>
            ) : bucketStatus?.available ? (
              <span>Firebase Storage bucket is enabled and ready for product uploads.</span>
            ) : (
              <span>
                {bucketStatus?.reason ||
                  'Firebase Storage is not configured. Enable Storage in Firebase Console before uploading.'}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isCheckingBucket}
          onClick={() => void runBucketCheck()}
          className="self-start sm:self-center shrink-0 min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#050B14] border border-white/15 text-[11px] font-medium text-slate-200 hover:text-white transition-colors"
        >
          <RefreshCw
            className={`h-3 w-3 ${isCheckingBucket ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Re-check
        </button>
      </div>

      {!lockTargetPath && (
        <div className="space-y-2.5">
          <label htmlFor={selectId} className="block text-xs font-medium text-slate-200">
            Select Catalog Product to Associate Photograph
          </label>

          {/* Compact Visual Product Picker */}
          <div
            className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto pr-1"
            role="listbox"
            aria-label="Catalog products"
          >
            {catalogProducts.map((prod) => {
              const isSelected =
                normalizeStoragePath(prod.image) === normalizeStoragePath(targetPath);
              const thumb = catalogImageUrls[prod.image] || prod.image;
              return (
                <button
                  key={prod.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelectTargetPath(prod.image)}
                  className={`p-1.5 rounded-lg border text-left transition-all flex flex-col gap-1 ${
                    isSelected
                      ? 'bg-[#1E90FF]/15 border-[#1E90FF] ring-1 ring-[#1E90FF]/40'
                      : 'bg-[#0A1220] border-white/10 hover:border-white/30'
                  }`}
                >
                  <div
                    className={`aspect-[4/3] w-full rounded overflow-hidden p-1 flex items-center justify-center ${
                      prod.imageBg === 'dark' ? 'bg-[#080C12]' : 'bg-white'
                    }`}
                  >
                    <img
                      src={thumb}
                      alt={prod.name}
                      className="w-full h-full object-contain"
                      loading="lazy"
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-white line-clamp-1">
                    {prod.name}
                  </span>
                </button>
              );
            })}
          </div>

          <select
            id={selectId}
            value={targetPath}
            onChange={(e) => handleSelectTargetPath(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-xs bg-[#0A1220] text-white rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF]"
          >
            {catalogProducts.map((prod) => (
              <option key={prod.id} value={prod.image} className="bg-[#0A1220] text-white">
                {prod.sku} · {prod.name} ({normalizeStoragePath(prod.image)})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
        <span className="break-all">
          Storage Path: <span className="text-slate-200">{normalizeStoragePath(targetPath)}</span>
        </span>
        <span
          className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-wider ${
            usingLiveStorage
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'bg-slate-800 text-slate-300 border border-white/10'
          }`}
        >
          {usingLiveStorage ? 'Firebase Storage' : 'Local Catalog Asset'}
        </span>
      </div>

      {/* Preview Area: New Selected File Preview vs Current Image */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-[#0A1220] border border-white/10 rounded-xl p-3 space-y-2">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Current Product Image
          </span>
          <div
            className={`aspect-[4/3] rounded-lg overflow-hidden p-2 flex items-center justify-center ${
              activeProductMatch?.imageBg === 'dark' ? 'bg-[#080C12]' : 'bg-white'
            }`}
          >
            {currentStorageUrl ? (
              <img
                src={currentStorageUrl}
                alt={activeProductMatch?.name || 'Current product'}
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-xs text-slate-400">No image available</span>
            )}
          </div>
          {activeProductMatch && (
            <p className="text-[11px] text-slate-300 truncate">
              {activeProductMatch.name} · <span className="font-mono">{activeProductMatch.sku}</span>
            </p>
          )}
        </div>

        <div className="bg-[#0A1220] border border-white/10 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#1E90FF]">
              New Photograph Preview
            </span>
            {selectedFile && !isUploading && (
              <button
                type="button"
                onClick={clearSelectedPreview}
                aria-label="Discard selected image preview"
                className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>

          <div className="aspect-[4/3] rounded-lg overflow-hidden p-2 bg-[#050B14] border border-dashed border-white/20 flex items-center justify-center">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Selected upload preview"
                className="w-full h-full object-contain"
              />
            ) : (
              <label
                htmlFor={inputId}
                className="cursor-pointer flex flex-col items-center justify-center text-center p-3 text-slate-300 hover:text-white transition-colors"
              >
                <ImagePlus className="h-6 w-6 text-[#1E90FF] mb-1.5" aria-hidden="true" />
                <span className="text-xs font-medium">Choose image from device</span>
                <span className="mt-0.5 text-[11px] text-slate-400">PNG, JPG, WebP up to 10 MB</span>
              </label>
            )}
          </div>

          {selectedFile && (
            <p className="text-[11px] text-slate-300 truncate font-mono">
              {selectedFile.name} · {formatFileSize(selectedFile.size)}
              {previewDimensions
                ? ` · ${previewDimensions.width}×${previewDimensions.height}px`
                : ''}
            </p>
          )}
        </div>
      </div>

      {/* Hidden File Input + Select Button */}
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        onChange={handleFileChange}
        className="sr-only"
      />

      {isUploading && (
        <div className="space-y-1.5" aria-live="polite">
          <div className="flex justify-between text-xs text-slate-300 font-mono">
            <span>Uploading to Firebase Storage...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1E90FF] transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 space-y-1 text-xs text-emerald-200"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
          {uploadedResult?.url && (
            <p className="text-[11px] font-mono text-emerald-300/90 break-all pl-6">
              {uploadedResult.url}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={isUploading || isDeleting}
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0A1220] border border-white/15 hover:border-[#1E90FF] text-xs font-semibold text-slate-200 hover:text-white transition-colors"
        >
          <ImagePlus className="h-4 w-4 text-[#1E90FF]" aria-hidden="true" />
          {selectedFile ? 'Choose Another Image' : 'Select Image'}
        </button>

        <button
          type="button"
          disabled={!selectedFile || isUploading || isDeleting || !canAttemptUpload}
          onClick={handleUpload}
          className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors"
        >
          {isUploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Uploading ({uploadProgress}%)
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload &amp; Save to Storage
            </>
          )}
        </button>

        {!confirmRemove ? (
          <button
            type="button"
            disabled={isUploading || isDeleting || !canAttemptUpload || !usingLiveStorage}
            onClick={() => {
              setErrorMessage('');
              setStatusMessage('');
              setConfirmRemove(true);
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-rose-200 transition-colors"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove Stored
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDelete}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition-colors"
            >
              {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Confirm Remove
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setConfirmRemove(false)}
              className="min-h-[44px] px-3 py-2 rounded-lg bg-[#0A1220] border border-white/15 text-xs text-slate-300 hover:text-white"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
