import React, { useState, useEffect, useContext } from "react";
import { Link } from "react-router-dom";
import { WorkspaceContext } from "../../context/WorkspaceContext";
import { getOrganization, updateOrganization } from "../../features/organizations/api/organizationApi";
import { setOrganizationLogo } from "../../features/media/api/mediaApi";
import MediaPickerModal from "../../features/media/components/MediaPickerModal";
import {
  FaBuilding,
  FaCheckCircle,
  FaHourglassHalf,
  FaExternalLinkAlt,
  FaSave,
  FaSpinner
} from "react-icons/fa";

export default function OrgProfilePage() {
  const { activeWorkspace, refreshOrganizations } = useContext(WorkspaceContext);
  const orgId = activeWorkspace?.orgId;
  const isOwner = activeWorkspace?.role === "OWNER";

  const [org, setOrg] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [location, setLocation] = useState("");
  const [logo, setLogo] = useState("");
  const [isLogoPickerOpen, setIsLogoPickerOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSelectLogo = async (asset) => {
    if (!isOwner) return;
    try {
      setSaving(true);
      setError("");
      await setOrganizationLogo(orgId, asset._id);
      const newLogoUrl = asset.variants?.medium?.url || asset.publicUrl;
      setLogo(newLogoUrl);
      setSuccess(true);
      refreshOrganizations();
      setTimeout(() => setSuccess(false), 4000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update organization logo.");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    async function loadData() {
      if (!orgId) return;
      setLoading(true);
      setError("");
      try {
        const data = await getOrganization(orgId);
        const item = data.organization || data;
        setOrg(item);
        setName(item.name || "");
        setDescription(item.description || "");
        setWebsite(item.website || "");
        setLocation(item.location || "");
        setLogo(item.logo || "");
      } catch (err) {
        setError(err.response?.data?.error || "Failed to load organization profile.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [orgId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isOwner) return;

    setError("");
    setSuccess(false);
    setSaving(true);

    try {
      const res = await updateOrganization(orgId, {
        name: name.trim(),
        description: description.trim(),
        website: website.trim(),
        location: location.trim(),
        logo: logo.trim()
      });
      setOrg(res.organization);
      setSuccess(true);
      refreshOrganizations();
      setTimeout(() => setSuccess(false), 4000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  if (!orgId) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <FaBuilding className="mx-auto text-4xl text-slate-300 mb-3" />
        <h2 className="text-base font-bold text-slate-800">No Organization Selected</h2>
        <p className="text-xs text-slate-500 mt-1">
          Switch to an organization workspace to configure its public profile.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400">
        <FaSpinner className="animate-spin text-2xl mx-auto mb-2 text-blue-600" />
        <p className="text-xs">Loading profile settings...</p>
      </div>
    );
  }

  const isVerified = org?.verificationStatus === "VERIFIED";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              Institutional Identity
            </span>
            {isVerified ? (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                <FaCheckCircle className="text-emerald-600" />
                <span>Verified Organization</span>
              </span>
            ) : (
              <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center gap-1">
                <FaHourglassHalf className="text-amber-500" />
                <span>Verification Pending</span>
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-1">{org?.name}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Public identity, documentation scope, and accreditation status.
          </p>
        </div>

        {org?.slug && (
          <Link
            to={`/organizations/${org.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg border border-slate-300 flex items-center gap-1.5 transition self-start sm:self-auto"
          >
            <span>View Public Profile</span>
            <FaExternalLinkAlt className="text-[10px]" />
          </Link>
        )}
      </div>

      {/* Notifications */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium flex items-center gap-2">
          <FaCheckCircle className="text-emerald-600" />
          <span>Organization profile updated successfully!</span>
        </div>
      )}

      {/* Edit Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6 space-y-4">
        <div>
          <label htmlFor="name-input" className="block text-xs font-semibold text-slate-700 mb-1">
            Organization Name <span className="text-red-500">*</span>
          </label>
          <input
            id="name-input"
            type="text"
            required
            disabled={!isOwner}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label htmlFor="desc-input" className="block text-xs font-semibold text-slate-700 mb-1">
            Institutional Description & Focus <span className="text-red-500">*</span>
          </label>
          <textarea
            id="desc-input"
            required
            rows={4}
            disabled={!isOwner}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="website-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Official Website
            </label>
            <input
              id="website-input"
              type="url"
              disabled={!isOwner}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://organization.org"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="location-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Regional Location
            </label>
            <input
              id="location-input"
              type="text"
              disabled={!isOwner}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Gilgit, Hunza, Skardu"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
            />
          </div>
        </div>

        {/* Organization Logo via MediaAsset (Part 27) */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Organization Identity Logo
          </label>
          <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
            <div className="w-16 h-16 rounded-xl border border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0">
              {logo ? (
                <img
                  src={logo}
                  alt={`${name || "Organization"} logo`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <FaBuilding className="text-2xl text-slate-300" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-800">
                Official Emblem / Seal
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Managed via cloud media storage. Only organization Owners can update the official logo.
              </p>
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={() => setIsLogoPickerOpen(true)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg shadow-2xs transition"
              >
                Change Logo
              </button>
            )}
          </div>
        </div>

        {/* Verification Status Explainer Box */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs text-slate-600">
          <div className="font-bold text-slate-800 flex items-center gap-1.5">
            <FaBuilding className="text-slate-500" />
            <span>8bloggen Organization Verification Standard</span>
          </div>
          <p className="leading-relaxed">
            Organization verification confirms that this profile legitimately represents the named institution. It does not replace Article source verification: every article published under this byline continues to undergo individual editorial fact-checking and source verification.
          </p>
        </div>

        {isOwner && (
          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center gap-2 transition disabled:opacity-50"
            >
              {saving ? <FaSpinner className="animate-spin text-xs" /> : <FaSave className="text-xs" />}
              <span>{saving ? "Saving Changes..." : "Save Profile Changes"}</span>
            </button>
          </div>
        )}
      </form>

      {/* Organization Logo Picker Modal */}
      {isLogoPickerOpen && (
        <MediaPickerModal
          isOpen={isLogoPickerOpen}
          onClose={() => setIsLogoPickerOpen(false)}
          onSelect={handleSelectLogo}
          organizationId={orgId}
          filterUsageType="ORGANIZATION_LOGO"
          title="Select Official Organization Logo"
        />
      )}
    </div>
  );
}
