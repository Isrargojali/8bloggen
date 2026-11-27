// client/src/features/organizations/components/CreateOrganizationModal.jsx

import React, { useState } from "react";
import { createOrganization } from "../api/organizationApi";
import { FaBuilding, FaTimes, FaSpinner, FaCheckCircle } from "react-icons/fa";

export default function CreateOrganizationModal({ isOpen, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [location, setLocation] = useState("");
  const [logo, setLogo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Organization name is required.");
      return;
    }
    if (!description.trim()) {
      setError("Organization description is required.");
      return;
    }

    setLoading(true);
    try {
      const res = await createOrganization({
        name: name.trim(),
        description: description.trim(),
        website: website.trim(),
        location: location.trim(),
        logo: logo.trim()
      });
      setSuccess(true);
      setTimeout(() => {
        onCreated(res.organization);
        onClose();
      }, 1000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create organization. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-org-title"
    >
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-sm font-bold">
              <FaBuilding />
            </div>
            <div>
              <h2 id="create-org-title" className="text-base font-bold text-slate-900">
                Establish Organization Profile
              </h2>
              <p className="text-xs text-slate-500">
                Publish reference articles with institutional bylines
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition cursor-pointer"
            aria-label="Close dialog"
          >
            <FaTimes className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium flex items-center gap-2">
              <FaCheckCircle className="text-emerald-600 text-sm" />
              <span>Organization profile created successfully! You are the designated Owner.</span>
            </div>
          )}

          <div>
            <label htmlFor="org-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Organization Name <span className="text-red-500">*</span>
            </label>
            <input
              id="org-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Gilgit Times Reference Institute"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label htmlFor="org-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Mission & Description <span className="text-red-500">*</span>
            </label>
            <textarea
              id="org-desc"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain the institution's scope, focus areas, and documentation background..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="org-website" className="block text-xs font-semibold text-slate-700 mb-1">
                Official Website
              </label>
              <input
                id="org-website"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://organization.org"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label htmlFor="org-location" className="block text-xs font-semibold text-slate-700 mb-1">
                Location
              </label>
              <input
                id="org-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Gilgit, Hunza, Skardu"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="org-logo" className="block text-xs font-semibold text-slate-700 mb-1">
              Logo Image URL (Optional)
            </label>
            <input
              id="org-logo"
              type="url"
              value={logo}
              onChange={(e) => setLogo(e.target.value)}
              placeholder="https://example.com/logo.png"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-lg text-[11px] text-blue-900 leading-relaxed">
            <span className="font-semibold block mb-0.5">Editorial Verification Standard</span>
            Organization profiles represent collective publishing entities. Upon creation, your profile is registered and queued for editorial verification by platform administrators.
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || success}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-2xs hover:shadow-xs transition flex items-center gap-1.5 disabled:opacity-50"
            >
              {loading && <FaSpinner className="animate-spin text-xs" />}
              <span>{loading ? "Creating..." : "Establish Organization"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
