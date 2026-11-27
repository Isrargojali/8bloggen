// client/src/features/media/components/MediaUploadModal.jsx

import React, { useState, useRef } from "react";
import { uploadMedia } from "../api/mediaApi";
import {
  FaCloudUploadAlt,
  FaTimes,
  FaCheckCircle,
  FaExclamationCircle,
  FaImage,
  FaInfoCircle
} from "react-icons/fa";

const LICENSE_OPTIONS = [
  { value: "UNKNOWN", label: "Unknown / Unspecified" },
  { value: "OWNED", label: "Original Work (Owned by Contributor / Org)" },
  { value: "PERMISSION_GRANTED", label: "Permission Granted by Rights Holder" },
  { value: "CC_BY", label: "Creative Commons Attribution (CC BY)" },
  { value: "CC_BY_SA", label: "Creative Commons Attribution-ShareAlike (CC BY-SA)" },
  { value: "CC0", label: "Public Domain Dedication (CC0)" },
  { value: "PUBLIC_DOMAIN", label: "Public Domain (Historical / Expired Copyright)" }
];

const USAGE_OPTIONS = [
  { value: "ARTICLE_IMAGE", label: "Article Body Image" },
  { value: "ARTICLE_COVER", label: "Article Cover Image" },
  { value: "ORGANIZATION_LOGO", label: "Organization Logo" },
  { value: "ARCHIVAL_IMAGE", label: "Archival Photograph / Historical Scan" },
  { value: "MAP", label: "Regional Map / Cartography" },
  { value: "DOCUMENT_SCAN", label: "Document / Manuscript Scan" }
];

export default function MediaUploadModal({
  isOpen,
  onClose,
  onSuccess,
  organizationId = null,
  initialUsageType = "ARTICLE_IMAGE"
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  // Metadata form fields
  const [altText, setAltText] = useState("");
  const [isDecorative, setIsDecorative] = useState(false);
  const [caption, setCaption] = useState("");
  const [credit, setCredit] = useState("");
  const [usageType, setUsageType] = useState(initialUsageType);
  const [licenseType, setLicenseType] = useState("UNKNOWN");
  const [copyrightHolder, setCopyrightHolder] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");

  // Upload status
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStep, setUploadStep] = useState(""); // "uploading" | "processing" | "done"
  const [errorMessage, setErrorMessage] = useState("");

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (< 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage("File exceeds the 10MB size limit. Please choose a smaller image.");
      return;
    }

    // Validate MIME
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setErrorMessage("Only JPEG, PNG, and WebP images are supported. SVG and GIF are disabled.");
      return;
    }

    setErrorMessage("");
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage("File exceeds the 10MB size limit.");
      return;
    }

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setErrorMessage("Only JPEG, PNG, and WebP images are supported.");
      return;
    }

    setErrorMessage("");
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMessage("Please select an image file to upload.");
      return;
    }

    try {
      setIsUploading(true);
      setErrorMessage("");
      setUploadStep("Uploading image to storage...");

      const formData = new FormData();
      formData.append("file", selectedFile);
      if (organizationId) {
        formData.append("organizationId", organizationId);
      }
      formData.append("usageType", usageType);
      formData.append("altText", altText.trim());
      formData.append("isDecorative", isDecorative ? "true" : "false");
      formData.append("caption", caption.trim());
      formData.append("credit", credit.trim());
      formData.append(
        "rights",
        JSON.stringify({
          licenseType,
          copyrightHolder: copyrightHolder.trim(),
          sourceUrl: sourceUrl.trim()
        })
      );

      setUploadStep("Processing responsive variants...");
      const res = await uploadMedia(formData);

      setUploadStep("Upload complete!");
      if (onSuccess) {
        onSuccess(res.asset);
      }
      handleClose();
    } catch (err) {
      console.error("Upload error:", err);
      setErrorMessage(err.response?.data?.error || err.message || "Failed to upload media asset.");
    } finally {
      setIsUploading(false);
      setUploadStep("");
    }
  };

  const handleClose = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setAltText("");
    setIsDecorative(false);
    setCaption("");
    setCredit("");
    setErrorMessage("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-upload-title"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-8 space-y-6 shadow-2xl border border-[#D8E0EA] my-4 sm:my-8 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center text-lg">
              <FaCloudUploadAlt />
            </div>
            <div>
              <h2 id="media-upload-title" className="text-base font-bold text-slate-900">
                Upload Media Asset
              </h2>
              <p className="text-xs text-slate-500">
                JPEG, PNG, or WebP up to 10MB. Stored with provenance and responsive variants.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
            aria-label="Close upload dialog"
          >
            <FaTimes />
          </button>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <FaExclamationCircle className="text-red-500 shrink-0 text-sm" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* File Picker / Dropzone */}
          {!previewUrl ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-blue-50/30 transition flex flex-col items-center justify-center space-y-3"
            >
              <div className="w-12 h-12 rounded-full bg-white shadow-2xs flex items-center justify-center text-blue-600 text-xl">
                <FaImage />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-700">
                  Click to select an image, or drag and drop here
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Formats: JPEG, PNG, WebP • Max size: 10MB
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          ) : (
            <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <img
                src={previewUrl}
                alt="Selected preview"
                className="w-20 h-20 rounded-lg object-cover border border-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">
                  {selectedFile?.name}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                  {(selectedFile.size / 1024).toFixed(1)} KB • {selectedFile.type}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setPreviewUrl(null);
                  }}
                  className="text-xs text-red-600 hover:underline mt-1 font-semibold cursor-pointer"
                >
                  Change image
                </button>
              </div>
            </div>
          )}

          {/* Metadata Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Alt Text (Accessibility - Part 13) */}
            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="media-alt-text" className="block text-xs font-bold text-slate-700">
                  Alternative Text (Alt Text)
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDecorative}
                    onChange={(e) => {
                      setIsDecorative(e.target.checked);
                      if (e.target.checked) setAltText("");
                    }}
                    className="rounded text-blue-600"
                  />
                  <span>Mark as decorative</span>
                </label>
              </div>
              <input
                id="media-alt-text"
                type="text"
                disabled={isDecorative}
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder={
                  isDecorative
                    ? "Decorative image (alt text not required)"
                    : "e.g. South façade of Baltit Fort overlooking the Hunza Valley"
                }
                className="w-full p-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-400"
              />
              <p className="text-[11px] text-slate-400">
                Important for accessibility. Required before reference article submission.
              </p>
            </div>

            {/* Caption */}
            <div className="space-y-1">
              <label htmlFor="media-caption" className="block text-xs font-bold text-slate-700">
                Editorial Caption
              </label>
              <input
                id="media-caption"
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="e.g. Traditional wooden window lattice carved in Hunza"
                className="w-full p-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Credit */}
            <div className="space-y-1">
              <label htmlFor="media-credit" className="block text-xs font-bold text-slate-700">
                Attribution / Photographer
              </label>
              <input
                id="media-credit"
                type="text"
                value={credit}
                onChange={(e) => setCredit(e.target.value)}
                placeholder="e.g. Photo: Ali Karim / 8bloggen"
                className="w-full p-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Usage Type */}
            <div className="space-y-1">
              <label htmlFor="media-usage" className="block text-xs font-bold text-slate-700">
                Intended Usage
              </label>
              <select
                id="media-usage"
                value={usageType}
                onChange={(e) => setUsageType(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {USAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* License Type */}
            <div className="space-y-1">
              <label htmlFor="media-license" className="block text-xs font-bold text-slate-700">
                Copyright & Rights License
              </label>
              <select
                id="media-license"
                value={licenseType}
                onChange={(e) => setLicenseType(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {LICENSE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="text-xs text-slate-500">
              {uploadStep && (
                <span className="font-semibold text-blue-700 animate-pulse flex items-center gap-1.5">
                  <FaInfoCircle />
                  <span>{uploadStep}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={handleClose}
                disabled={isUploading}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer min-h-[36px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!selectedFile || isUploading}
                className="px-5 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition disabled:opacity-50 cursor-pointer shadow-xs min-h-[36px]"
              >
                {isUploading ? "Uploading..." : "Save & Upload Asset"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
