// client/src/context/WorkspaceContext.jsx

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { AuthContext } from "./AuthContext";
import { getMyOrganizations } from "../features/organizations/api/organizationApi";

export const WorkspaceContext = createContext();

export function WorkspaceProvider({ children }) {
  const { user } = useContext(AuthContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const [organizations, setOrganizations] = useState([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);

  // Active workspace state: type: "personal" | "organization", orgId, org, role
  const [activeWorkspace, setActiveWorkspace] = useState(() => {
    const orgParam = searchParams.get("org");
    if (orgParam) {
      return { type: "organization", orgId: orgParam, org: null, role: null };
    }
    const saved = localStorage.getItem("8bloggen_active_workspace");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // Fallback
      }
    }
    return { type: "personal", orgId: null, org: null, role: null };
  });

  const refreshOrganizations = useCallback(async () => {
    if (!user) {
      setOrganizations([]);
      return;
    }
    setLoadingOrgs(true);
    try {
      const orgs = await getMyOrganizations();
      setOrganizations(orgs);

      // Re-hydrate active workspace if currently pointing to an org
      setActiveWorkspace((prev) => {
        if (prev.type === "organization" && prev.orgId) {
          const match = orgs.find((o) => o._id === prev.orgId || o.slug === prev.orgId);
          if (match) {
            const updated = {
              type: "organization",
              orgId: match._id,
              org: match,
              role: match.role
            };
            localStorage.setItem("8bloggen_active_workspace", JSON.stringify(updated));
            return updated;
          }
        }
        return prev;
      });
    } catch (err) {
      console.warn("Failed to load organizations in workspace:", err);
    } finally {
      setLoadingOrgs(false);
    }
  }, [user]);

  useEffect(() => {
    refreshOrganizations();
  }, [refreshOrganizations]);

  // Sync when searchParams change
  useEffect(() => {
    const orgParam = searchParams.get("org");
    if (orgParam) {
      const match = organizations.find((o) => o._id === orgParam || o.slug === orgParam);
      if (match) {
        const nextWs = {
          type: "organization",
          orgId: match._id,
          org: match,
          role: match.role
        };
        setActiveWorkspace(nextWs);
        localStorage.setItem("8bloggen_active_workspace", JSON.stringify(nextWs));
      }
    } else if (activeWorkspace.type === "personal") {
      localStorage.setItem(
        "8bloggen_active_workspace",
        JSON.stringify({ type: "personal", orgId: null, org: null, role: null })
      );
    }
  }, [searchParams, organizations]);

  const switchWorkspace = (type, orgId = null) => {
    if (type === "personal") {
      const personalWs = { type: "personal", orgId: null, org: null, role: null };
      setActiveWorkspace(personalWs);
      localStorage.setItem("8bloggen_active_workspace", JSON.stringify(personalWs));
      // Remove org param from URL
      searchParams.delete("org");
      setSearchParams(searchParams);
    } else if (type === "organization" && orgId) {
      const match = organizations.find((o) => o._id === orgId || o.slug === orgId);
      if (match) {
        const orgWs = {
          type: "organization",
          orgId: match._id,
          org: match,
          role: match.role
        };
        setActiveWorkspace(orgWs);
        localStorage.setItem("8bloggen_active_workspace", JSON.stringify(orgWs));
        searchParams.set("org", match._id);
        setSearchParams(searchParams);
      }
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        organizations,
        loadingOrgs,
        activeWorkspace,
        switchWorkspace,
        refreshOrganizations
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
