// client/src/features/media/components/MediaPickerModal.jsx

import React, { useState, useEffect, useCallback } from "react";
import { getMyMedia } from "../api/mediaApi";
import MediaUploadModal from "./MediaUploadModal";
import {
  FaTimes,
  FaSearch,
  FaCloudUploadAlt,
  FaCheck,
  FaImage,
  FaInfoCircle
} from "react-icons/fa";

export default function MediaPickerModal({
  isOpen,
  onClose,
  onSelect,
  organizationId = null,
  title = "Select Image from Media Library",
  filterUsageType = null
}) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const fetchAssets = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    setError("");
    try {
      const params = { limit: 50 };
      if (organizationId) {
        params.organizationId = organizationId;
      }
      if (filterUsageType) {
        params.usageType = filterUsageType;
      }
      const data = await getMyMedia(params);
      setAssets(data.assets || []);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load media library assets.");
    } finally {
      setLoading(false);
    }
  }, [isOpen, organizationId, filterUsageType]);

  useEffect(() => {
    if (isOpen) {
      setSelectedAsset(null);
      fetchAssets();
    }
  }, [isOpen, fetchAssets]);

  if (!isOpen) return null;

  const filteredAssets = assets.filter((asset) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (asset.originalFilename && asset.originalFilename.toLowerCase().includes(q)) ||
      (asset.altText && asset.altText.toLowerCase().includes(q)) ||
      (asset.caption && asset.caption.toLowerCase().includes(q))
    );
  });

  const handleConfirm = () => {
    if (selectedAsset) {
      onSelect(selectedAsset);
      onClose();
    }
  };

  const handleUploadSuccess = (newAsset) => {
    setIsUploadOpen(false);
    // Refresh list and select the newly uploaded asset
    setAssets((prev) => [newAsset, ...prev]);
    setSelectedAsset(newAsset);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-modal-title"
    >
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-fadeIn">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 dark:border-stone-800">
          <div>
            <h2 id="picker-modal-title" className="text-lg sm:text-xl font-serif font-bold text-stone-900 dark:text-stone-100">
              {title}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              {organizationId ? "Organization Media Library" : "Personal Contributor Media"}
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-hover rounded-lg transition"
            >
              <FaCloudUploadAlt />
              <span className="hidden xs:inline">Upload New</span>
              <span className="xs:hidden">Upload</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition"
            >
              <FaTimes />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="px-4 sm:px-6 py-3 border-b border-stone-100 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm w-full">
            <FaSearch className="absolute left-3 top-2.5 text-stone-400 text-xs" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by filename, alt text, or caption..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <span className="text-xs text-stone-500">
            {filteredAssets.length} {filteredAssets.length === 1 ? "asset" : "assets"} available
          </span>
        </div>

        {/* Body / Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-h-[260px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 text-stone-400">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3"></div>
              <p className="text-xs">Loading media assets...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-64 text-rose-500">
              <FaInfoCircle className="text-3xl mb-2" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-stone-400 text-center">
              <FaImage className="text-4xl mb-3 opacity-40" />
              <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
                No media assets found
              </p>
              <p className="text-xs text-stone-500 max-w-xs mt-1">
                Upload images to attach to your articles, archival entries, or organization profile.
              </p>
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="mt-4 px-4 py-2 text-xs font-semibold text-primary border border-primary/30 rounded-lg hover:bg-primary/5 transition"
              >
                Upload an image now
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {filteredAssets.map((asset) => {
                const isSelected = selectedAsset?._id === asset._id;
                const thumbUrl = asset.variants?.thumbnail?.url || asset.publicUrl;
                return (
                  <div
                    key={asset._id}
                    onClick={() => setSelectedAsset(asset)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedAsset(asset);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    className={`group relative rounded-lg overflow-hidden border transition cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-primary ${
                      isSelected
                        ? "border-primary ring-2 ring-primary/40 bg-primary/5"
                        : "border-stone-200 dark:border-stone-800 hover:border-stone-400 dark:hover:border-stone-600 bg-stone-50 dark:bg-stone-900"
                    }`}
                  >
                    <div className="aspect-square w-full overflow-hidden bg-stone-100 dark:bg-stone-950 flex items-center justify-center">
                      <img
                        src={thumbUrl}
                        alt={asset.altText || asset.originalFilename}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                      />
                    </div>
                    {isSelected && (
                      <div className="absolute top-2 right-2 bg-primary text-white rounded-full p-1 shadow">
                        <FaCheck className="text-xs" />
                      </div>
                    )}
                    <div className="p-2">
                      <p className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate" title={asset.originalFilename}>
                        {asset.originalFilename}
                      </p>
                      <p className="text-[10px] text-stone-500 truncate mt-0.5">
                        {asset.width && asset.height ? `${asset.width} × ${asset.height} • ` : ""}
                        {(asset.sizeBytes / 1024).toFixed(0)} KB
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Asset Details Footer */}
        {selectedAsset && (
          <div className="px-6 py-3 border-t border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-950/80 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={selectedAsset.variants?.thumbnail?.url || selectedAsset.publicUrl}
                alt=""
                className="w-10 h-10 object-cover rounded border border-stone-200 dark:border-stone-700"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                  {selectedAsset.originalFilename}
                </p>
                <p className="text-[11px] text-stone-500 truncate">
                  Alt: {selectedAsset.isDecorative ? "Decorative (empty)" : selectedAsset.altText || "(No alt text specified)"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="px-5 py-2 text-xs font-semibold text-white bg-primary hover:bg-primary-hover rounded-lg shadow-sm transition"
              >
                Use Selected Image
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Nested Upload Modal */}
      {isUploadOpen && (
        <MediaUploadModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onSuccess={handleUploadSuccess}
          organizationId={organizationId}
          initialUsageType={filterUsageType || "ARTICLE_IMAGE"}
        />
      )}
    </div>
  );
}
