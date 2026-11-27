import React, { Suspense, lazy } from "react";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { RequireAuth, RequireAdmin, RequireModerator } from "./components/ProtectedRoute";

// Contributor Workspace (Phase 3 & 6) - Code-split via lazy loading
const ContributorWorkspaceLayout = lazy(() => import("./components/layout/ContributorWorkspaceLayout"));
const WorkspaceOverview = lazy(() => import("./pages/workspace/WorkspaceOverview"));
const MyArticles = lazy(() => import("./pages/workspace/MyArticles"));
const NewArticle = lazy(() => import("./pages/workspace/NewArticle"));
const EditArticle = lazy(() => import("./pages/workspace/EditArticle"));
const OrgTeamPage = lazy(() => import("./pages/workspace/OrgTeamPage"));
const OrgProfilePage = lazy(() => import("./pages/workspace/OrgProfilePage"));
const MediaLibraryPage = lazy(() => import("./pages/workspace/MediaLibraryPage"));
const PlanUsagePage = lazy(() => import("./pages/workspace/PlanUsagePage"));

// Internal Moderation & Admin Review Desk (Phase 4, 6, & 10)
const InternalModeratorLayout = lazy(() => import("./components/layout/InternalModeratorLayout"));
const InternalLandingPage = lazy(() => import("./pages/internal/InternalLandingPage"));
const ModerationQueuePage = lazy(() => import("./pages/internal/ModerationQueuePage"));
const OrganizationsQueuePage = lazy(() => import("./pages/internal/OrganizationsQueuePage"));
const UserManagementPage = lazy(() => import("./pages/internal/UserManagementPage"));
const AdminPlansPage = lazy(() => import("./pages/internal/AdminPlansPage"));
const AdminAdvertisingPage = lazy(() => import("./pages/internal/AdminAdvertisingPage"));
const ContactInboxPage = lazy(() => import("./pages/internal/ContactInboxPage"));

// Public Editorial Experience (Phase 5, 6, & Hardening)
import PublicEditorialLayout from "./components/layout/PublicEditorialLayout";
import ErrorBoundary from "./components/common/ErrorBoundary";
import ReferenceHome from "./pages/public/ReferenceHome";
const ArticleReader = lazy(() => import("./pages/public/ArticleReader"));
const CategoryArchive = lazy(() => import("./pages/public/CategoryArchive"));
const ContributorProfile = lazy(() => import("./pages/public/ContributorProfile"));
const SearchResults = lazy(() => import("./pages/public/SearchResults"));
const NotFound = lazy(() => import("./pages/public/NotFound"));
const OrganizationProfile = lazy(() => import("./pages/public/OrganizationProfile"));

// Preserved & Unified Public/Auth Pages
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const Blogs = lazy(() => import("./pages/Blogs"));
const BlogView = lazy(() => import("./pages/BlogView"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));

function LoadingFallback() {
  return (
    <div className="py-20 text-center text-xs text-slate-400 font-mono">
      Loading view...
    </div>
  );
}

function App() {
  const location = useLocation();
  const isInternal = location.pathname.startsWith("/internal");
  const isWorkspace = location.pathname.startsWith("/workspace");

  return (
    <AuthProvider>
      <WorkspaceProvider>
        {isInternal ? (
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              {/* Internal Desk Overview */}
              <Route
                path="/internal"
                element={
                  <RequireModerator>
                    <InternalLandingPage />
                  </RequireModerator>
                }
              />

              {/* Review Queue (Moderator + Admin) */}
              <Route
                path="/internal/moderation"
                element={
                  <RequireModerator>
                    <InternalModeratorLayout>
                      <ModerationQueuePage />
                    </InternalModeratorLayout>
                  </RequireModerator>
                }
              />
              <Route
                path="/internal/moderation/:articleId"
                element={
                  <RequireModerator>
                    <InternalModeratorLayout>
                      <ModerationQueuePage />
                    </InternalModeratorLayout>
                  </RequireModerator>
                }
              />

              {/* Organizations Desk (Admin Only) */}
              <Route
                path="/internal/organizations"
                element={
                  <RequireAdmin>
                    <InternalModeratorLayout>
                      <OrganizationsQueuePage />
                    </InternalModeratorLayout>
                  </RequireAdmin>
                }
              />
              <Route
                path="/internal/organizations/:orgId"
                element={
                  <RequireAdmin>
                    <InternalModeratorLayout>
                      <OrganizationsQueuePage />
                    </InternalModeratorLayout>
                  </RequireAdmin>
                }
              />

              {/* User Management & Roles (Admin Only) */}
              <Route
                path="/internal/users"
                element={
                  <RequireAdmin>
                    <UserManagementPage />
                  </RequireAdmin>
                }
              />

              {/* Plans & Quotas (Admin Only) */}
              <Route
                path="/internal/plans"
                element={
                  <RequireAdmin>
                    <InternalModeratorLayout>
                      <AdminPlansPage />
                    </InternalModeratorLayout>
                  </RequireAdmin>
                }
              />

              {/* Advertising & Sponsorships (Admin Only) */}
              <Route
                path="/internal/advertising"
                element={
                  <RequireAdmin>
                    <InternalModeratorLayout>
                      <AdminAdvertisingPage />
                    </InternalModeratorLayout>
                  </RequireAdmin>
                }
              />

              {/* Contact Inbox (Admin Only) */}
              <Route
                path="/internal/contact"
                element={
                  <RequireAdmin>
                    <InternalModeratorLayout>
                      <ContactInboxPage />
                    </InternalModeratorLayout>
                  </RequireAdmin>
                }
              />

              {/* Fallback internal redirect */}
              <Route path="*" element={<Navigate to="/internal" replace />} />
            </Routes>
          </Suspense>
        ) : isWorkspace ? (
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route
                path="/workspace"
                element={
                  <RequireAuth>
                    <ContributorWorkspaceLayout>
                      <WorkspaceOverview />
                    </ContributorWorkspaceLayout>
                  </RequireAuth>
                }
              />
              <Route
                path="/workspace/articles"
                element={
                  <RequireAuth>
                    <ContributorWorkspaceLayout>
                      <MyArticles />
                    </ContributorWorkspaceLayout>
                  </RequireAuth>
                }
              />
              <Route
                path="/workspace/articles/new"
                element={
                  <RequireAuth>
                    <ContributorWorkspaceLayout>
                      <NewArticle />
                    </ContributorWorkspaceLayout>
                  </RequireAuth>
                }
              />
              <Route
                path="/workspace/articles/:id/edit"
                element={
                  <RequireAuth>
                    <ContributorWorkspaceLayout>
                      <EditArticle />
                    </ContributorWorkspaceLayout>
                  </RequireAuth>
                }
              />
              <Route
                path="/workspace/team"
                element={
                  <RequireAuth>
                    <ContributorWorkspaceLayout>
                      <OrgTeamPage />
                    </ContributorWorkspaceLayout>
                  </RequireAuth>
                }
              />
              <Route
                path="/workspace/profile"
                element={
                  <RequireAuth>
                    <ContributorWorkspaceLayout>
                      <OrgProfilePage />
                    </ContributorWorkspaceLayout>
                  </RequireAuth>
                }
              />
              <Route
                path="/workspace/media"
                element={
                  <RequireAuth>
                    <ContributorWorkspaceLayout>
                      <MediaLibraryPage />
                    </ContributorWorkspaceLayout>
                  </RequireAuth>
                }
              />
              <Route
                path="/workspace/plan"
                element={
                  <RequireAuth>
                    <ContributorWorkspaceLayout>
                      <PlanUsagePage />
                    </ContributorWorkspaceLayout>
                  </RequireAuth>
                }
              />
              {/* Fallback workspace redirect */}
              <Route path="*" element={<Navigate to="/workspace" replace />} />
            </Routes>
          </Suspense>
        ) : (
          <PublicEditorialLayout>
            <ErrorBoundary>
              <Suspense fallback={<LoadingFallback />}>
                <Routes>
                  {/* Public Reference Pages */}
                  <Route path="/" element={<ReferenceHome />} />
                  <Route path="/articles/:slug" element={<ArticleReader />} />
                  <Route path="/category/:slug" element={<CategoryArchive />} />
                  <Route path="/contributors/:id" element={<ContributorProfile />} />
                  <Route path="/organizations/:slug" element={<OrganizationProfile />} />
                  <Route path="/search" element={<SearchResults />} />

                  {/* Unified Role-Based Auth Routes */}
                  <Route path="/login" element={<Login />} />
                  <Route path="/auth" element={<Navigate to="/login" replace />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/admin/login" element={<Login />} />
                  <Route path="/admin/signup" element={<Navigate to="/signup" replace />} />

                  {/* Legacy Public Pages preserved within Editorial Experience */}
                  <Route path="/blogs" element={<Blogs />} />
                  <Route path="/blogs/:id" element={<BlogView />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/contact" element={<Contact />} />

                  {/* Legacy Admin & Dashboard Redirects */}
                  <Route
                    path="/admin/dashboard"
                    element={<Navigate to="/internal" replace />}
                  />
                  <Route
                    path="/dashboard"
                    element={<Navigate to="/workspace" replace />}
                  />
                  <Route
                    path="/dashboard/account-settings"
                    element={<Navigate to="/workspace/profile" replace />}
                  />
                  <Route
                    path="/dashboard/blogs"
                    element={<Navigate to="/workspace/articles" replace />}
                  />
                  <Route
                    path="/dashboard/blogs/create"
                    element={<Navigate to="/workspace/articles/new" replace />}
                  />
                  <Route
                    path="/dashboard/blogs/edit/:id"
                    element={<Navigate to="/workspace/articles" replace />}
                  />

                  {/* 404 Catch-All */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </PublicEditorialLayout>
        )}
      </WorkspaceProvider>
    </AuthProvider>
  );
}

export default App;
