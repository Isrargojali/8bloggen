// client/src/pages/workspace/PlanUsagePage.jsx

import React, { useState, useEffect, useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { WorkspaceContext } from "../../context/WorkspaceContext";
import {
  getMySubscription,
  getMyUsage,
  getPlans,
  getOrgSubscription,
  getOrgUsage
} from "../../features/plans/api/plansApi";
import {
  FaLayerGroup,
  FaFileAlt,
  FaHdd,
  FaImages,
  FaUsers,
  FaCheckCircle,
  FaExclamationTriangle,
  FaInfoCircle,
  FaSyncAlt,
  FaShieldAlt,
  FaLock
} from "react-icons/fa";

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export default function PlanUsagePage() {
  const { user } = useContext(AuthContext);
  const { activeWorkspace } = useContext(WorkspaceContext);

  const isOrg = activeWorkspace?.type === "organization" && activeWorkspace.orgId;
  const orgId = activeWorkspace?.orgId;
  const isOrgOwner = isOrg && activeWorkspace.role === "OWNER";

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [subscription, setSubscription] = useState(null);
  const [usage, setUsage] = useState(null);
  const [availablePlans, setAvailablePlans] = useState([]);

  const fetchData = async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      if (isOrg) {
        const usagePromise = getOrgUsage(orgId);
        const subPromise = isOrgOwner
          ? getOrgSubscription(orgId).catch(() => null)
          : Promise.resolve(null);
        const plansPromise = getPlans("organization").catch(() => ({ plans: [] }));

        const [usageData, subData, plansData] = await Promise.all([
          usagePromise,
          subPromise,
          plansPromise
        ]);

        setUsage(usageData);
        if (subData) {
          setSubscription(subData.subscription);
        } else if (usageData.plan) {
          setSubscription({ plan: usageData.plan, status: "ACTIVE" });
        }
        setAvailablePlans(plansData.plans || []);
      } else {
        const [subData, usageData, plansData] = await Promise.all([
          getMySubscription(),
          getMyUsage(),
          getPlans("personal")
        ]);

        setSubscription(subData.subscription);
        setUsage(usageData);
        setAvailablePlans(plansData.plans || []);
      }
    } catch (err) {
      console.error("Failed to fetch plan and usage data:", err);
      setError(err.response?.data?.error || "Failed to load usage snapshot.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isOrg, orgId]);

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-slate-300 border-t-indigo-600 mb-4" />
        <p className="text-sm font-medium text-slate-500">Loading plan and usage snapshot...</p>
      </div>
    );
  }

  const plan = subscription?.plan || usage?.plan || { name: "Free", limits: {} };
  const limits = usage?.limits || plan.limits || {};
  const currentUsage = usage?.usage || {};
  const warnings = usage?.warnings || {};

  // Metrics
  const pubLimit = limits.publishedArticles || 1;
  const pubUsed = currentUsage.publishedArticles || 0;
  const pubPercent = Math.min(100, Math.round((pubUsed / pubLimit) * 100));

  const storageLimit = limits.totalStorageBytes || 100 * 1024 * 1024;
  const storageUsed = currentUsage.storageBytes || 0;
  const storagePercent = Math.min(100, Math.round((storageUsed / storageLimit) * 100));

  const seatsLimit = limits.organizationSeats;
  const seatsUsed = currentUsage.seats;
  const seatsPercent = seatsLimit ? Math.min(100, Math.round((seatsUsed / seatsLimit) * 100)) : 0;

  const imagesPerArticle = limits.imagesPerArticle || 3;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {isOrg ? "Organization Plan & Quotas" : "Contributor Plan & Usage"}
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {plan.name || "Default Plan"}
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {isOrg
              ? "Resource quotas and publishing capacity for this publishing organization."
              : "Monitor your published article capacity, media cloud storage, and plan allowances."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-2xs hover:bg-slate-50 transition disabled:opacity-50"
          >
            <FaSyncAlt className={`text-xs ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh Usage"}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
          <FaExclamationTriangle className="text-rose-500 mt-0.5 shrink-0" />
          <div>{error}</div>
        </div>
      )}

      {/* Editorial vs Commercial Separation Notice (Part 13 & 40) */}
      <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 flex items-start gap-3 text-xs text-indigo-900 leading-relaxed">
        <FaShieldAlt className="text-indigo-600 mt-0.5 shrink-0 text-base" />
        <div>
          <span className="font-bold">Editorial Integrity Principle:</span> Plan quotas manage platform storage and publishing resource capacity only. Paid plans never bypass article verification, skip editorial moderation, or alter source citation requirements.
        </div>
      </div>

      {/* Usage Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Published Articles Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <FaFileAlt className="text-lg" />
              </div>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  pubPercent >= 100
                    ? "bg-rose-100 text-rose-800"
                    : pubPercent >= 80
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {pubPercent >= 100 ? "Quota Reached" : `${pubPercent}% Used`}
              </span>
            </div>

            <h3 className="text-sm font-semibold text-slate-700">Published Articles</h3>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-slate-900">{pubUsed}</span>
              <span className="text-sm text-slate-500 font-medium">/ {pubLimit} limit</span>
            </div>

            {/* Meter Bar */}
            <div className="w-full bg-slate-100 rounded-full h-2 mt-4 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${
                  pubPercent >= 100
                    ? "bg-rose-500"
                    : pubPercent >= 80
                    ? "bg-amber-500"
                    : "bg-indigo-600"
                }`}
                style={{ width: `${pubPercent}%` }}
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            {pubPercent >= 100 ? (
              <p className="text-xs text-rose-700 font-medium flex items-center gap-1.5">
                <FaInfoCircle className="shrink-0" />
                Limit reached. Existing drafts remain safe.
              </p>
            ) : pubPercent >= 80 ? (
              <p className="text-xs text-amber-700 font-medium flex items-center gap-1.5">
                <FaExclamationTriangle className="shrink-0" />
                Approaching published article quota.
              </p>
            ) : (
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <FaCheckCircle className="text-emerald-500 shrink-0" />
                Unlimited drafting always permitted.
              </p>
            )}
          </div>
        </div>

        {/* Media Storage Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <FaHdd className="text-lg" />
              </div>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  storagePercent >= 100
                    ? "bg-rose-100 text-rose-800"
                    : storagePercent >= 80
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {storagePercent >= 100 ? "Storage Full" : `${storagePercent}% Used`}
              </span>
            </div>

            <h3 className="text-sm font-semibold text-slate-700">Cloud Media Storage</h3>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-slate-900">
                {formatBytes(storageUsed)}
              </span>
              <span className="text-sm text-slate-500 font-medium">/ {formatBytes(storageLimit)}</span>
            </div>

            {/* Meter Bar */}
            <div className="w-full bg-slate-100 rounded-full h-2 mt-4 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${
                  storagePercent >= 100
                    ? "bg-rose-500"
                    : storagePercent >= 80
                    ? "bg-amber-500"
                    : "bg-emerald-500"
                }`}
                style={{ width: `${storagePercent}%` }}
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            {storagePercent >= 100 ? (
              <p className="text-xs text-rose-700 font-medium flex items-center gap-1.5">
                <FaInfoCircle className="shrink-0" />
                Storage full. Existing media remains safe.
              </p>
            ) : storagePercent >= 80 ? (
              <p className="text-xs text-amber-700 font-medium flex items-center gap-1.5">
                <FaExclamationTriangle className="shrink-0" />
                Approaching cloud storage limit.
              </p>
            ) : (
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <FaCheckCircle className="text-emerald-500 shrink-0" />
                Aggregated from verified media assets.
              </p>
            )}
          </div>
        </div>

        {/* Organization Seats Card OR Image Limits Card */}
        {isOrg ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600">
                  <FaUsers className="text-lg" />
                </div>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    seatsPercent >= 100
                      ? "bg-rose-100 text-rose-800"
                      : seatsPercent >= 80
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {seatsPercent >= 100 ? "All Seats Taken" : `${seatsPercent}% Seats`}
                </span>
              </div>

              <h3 className="text-sm font-semibold text-slate-700">Team Seats</h3>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900">{seatsUsed}</span>
                <span className="text-sm text-slate-500 font-medium">/ {seatsLimit} active members</span>
              </div>

              {/* Meter Bar */}
              <div className="w-full bg-slate-100 rounded-full h-2 mt-4 overflow-hidden">
                <div
                  className={`h-2 rounded-full transition-all duration-500 ${
                    seatsPercent >= 100
                      ? "bg-rose-500"
                      : seatsPercent >= 80
                      ? "bg-amber-500"
                      : "bg-sky-500"
                  }`}
                  style={{ width: `${seatsPercent}%` }}
                />
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100">
              {seatsPercent >= 100 ? (
                <p className="text-xs text-rose-700 font-medium flex items-center gap-1.5">
                  <FaLock className="shrink-0" />
                  Seat limit reached. Existing members unaffected.
                </p>
              ) : (
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <FaCheckCircle className="text-emerald-500 shrink-0" />
                  Counts active team members.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-lg bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
                  <FaImages className="text-lg" />
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                  Per Article
                </span>
              </div>

              <h3 className="text-sm font-semibold text-slate-700">Images Per Article</h3>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900">
                  {imagesPerArticle}
                </span>
                <span className="text-sm text-slate-500 font-medium">unique images allowed</span>
              </div>

              <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                Applies to the cover image plus any embedded body images. Reusing the same image does not consume additional slots.
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100">
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <FaCheckCircle className="text-emerald-500 shrink-0" />
                Enforced during article submission.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Current Subscription Details & Upgrade Disclaimers */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">Subscription & Entitlements</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Plan configuration and features currently associated with your account.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700">
              Status: {subscription?.status || "ACTIVE"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-xs font-medium text-slate-500">Plan Name</span>
            <div className="text-base font-bold text-slate-800 mt-1">{plan.name}</div>
            <div className="text-xs text-slate-400 mt-0.5 font-mono">slug: {plan.slug || "default"}</div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-xs font-medium text-slate-500">Price & Billing</span>
            <div className="text-base font-bold text-slate-800 mt-1">
              {plan.price === 0 ? "Free / Pilot" : `${plan.currency || "PKR"} ${plan.price}`}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Billed {plan.billingPeriod?.toLowerCase() || "monthly"}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-xs font-medium text-slate-500">Upgrade Availability</span>
            <div className="text-sm font-semibold text-slate-700 mt-1">Pilot Phase</div>
            <div className="text-xs text-slate-500 mt-0.5">
              Self-serve checkout is not enabled during the pilot program.
            </div>
          </div>
        </div>

        {/* Feature Tags */}
        {plan.features && plan.features.length > 0 && (
          <div className="mt-6">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-2">
              Included Plan Capabilities
            </span>
            <div className="flex flex-wrap gap-2">
              {plan.features.map((feat) => (
                <span
                  key={feat}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
                >
                  <FaCheckCircle className="text-emerald-500 text-xs" />
                  {feat.replace(/_/g, " ")}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Responsible Upgrade Callout (Part 19: NO FAKE CHECKOUT) */}
        <div className="mt-8 p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-bold text-slate-800">Need higher publishing capacity?</h4>
            <p className="text-xs text-slate-600 mt-0.5">
              For additional published article capacity, larger storage allocations, or team expansions, please contact the platform administration team.
            </p>
          </div>
          <button
            type="button"
            onClick={() => alert("Upgrade requests are handled manually during the pilot program. Please contact the platform administration.")}
            className="px-4 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-lg shadow-2xs transition shrink-0"
          >
            Contact Admin
          </button>
        </div>
      </div>
    </div>
  );
}
