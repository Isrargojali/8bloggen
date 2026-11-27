import React, { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

export const RequireAuth = ({ children }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  const token = localStorage.getItem("token") || localStorage.getItem("authToken");

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-slate-400 border-t-transparent"></div>
      </div>
    );
  }

  if (!token || !user) {
    const returnPath = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?returnTo=${returnPath}`} state={{ from: location }} replace />;
  }

  return children;
};

export const RequireAdmin = ({ children }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  const token = localStorage.getItem("token") || localStorage.getItem("authToken");

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-[#0B0F14] text-white">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-teal-500 border-t-transparent"></div>
      </div>
    );
  }

  if (!token || !user) {
    const returnPath = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?returnTo=${returnPath}`} state={{ from: location }} replace />;
  }

  const isAdmin = user.role === "admin" || user.isAdmin === true;
  if (!isAdmin) {
    return <Navigate to="/workspace" replace />;
  }

  return children;
};

export const RequireModerator = ({ children }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  const token = localStorage.getItem("token") || localStorage.getItem("authToken");

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-[#0B0F14] text-white">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-teal-500 border-t-transparent"></div>
      </div>
    );
  }

  if (!token || !user) {
    const returnPath = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?returnTo=${returnPath}`} state={{ from: location }} replace />;
  }

  const isModeratorOrAdmin = user.role === "moderator" || user.role === "admin" || user.isAdmin === true;
  if (!isModeratorOrAdmin) {
    return <Navigate to="/workspace" replace />;
  }

  return children;
};


