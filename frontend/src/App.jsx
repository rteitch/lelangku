import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LiteModeProvider } from './context/LiteModeContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import { Suspense, lazy } from 'react';

// Lazy load pages for code-splitting
const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const LotDetailPage = lazy(() => import('./pages/LotDetailPage'));
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'));
const CreateLotPage = lazy(() => import('./pages/CreateLotPage'));
const SellerAnalytics = lazy(() => import('./pages/SellerAnalytics'));
const EditLotPage = lazy(() => import('./pages/EditLotPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const InvoicesPage = lazy(() => import('./pages/InvoicesPage'));
const WatchlistPage = lazy(() => import('./pages/WatchlistPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="animate-spin w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full" />
    </div>
  );
}

function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role)) return <Navigate to="/" replace />;
  return children;
}

function GuestRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <AuthProvider>
    <ThemeProvider>
    <LiteModeProvider>
        <Router>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3000,
              style: { background: '#1f2937', color: '#fff', fontSize: '14px', borderRadius: '10px' },
              success: { iconTheme: { primary: '#22c55e', secondary: '#fff' } },
              error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
            }}
          />
          <Layout>
            <Suspense fallback={<LoadingSpinner />}>
              <Routes>
                {/* Public */}
                <Route path="/" element={<HomePage />} />
                <Route path="/lot/:id" element={<LotDetailPage />} />

                {/* Guest only */}
                <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
                <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />

                {/* Authenticated */}
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
                <Route path="/invoices" element={<ProtectedRoute><InvoicesPage /></ProtectedRoute>} />
                <Route path="/watchlist" element={<ProtectedRoute roles={['BIDDER']}><WatchlistPage /></ProtectedRoute>} />

                {/* Seller */}
                <Route path="/seller" element={<ProtectedRoute roles={['SELLER', 'ADMIN']}><SellerDashboard /></ProtectedRoute>} />
                <Route path="/seller/create-lot" element={<ProtectedRoute roles={['SELLER', 'ADMIN']}><CreateLotPage /></ProtectedRoute>} />
                <Route path="/seller/edit-lot/:id" element={<ProtectedRoute roles={['SELLER', 'ADMIN']}><EditLotPage /></ProtectedRoute>} />
                <Route path="/seller/analytics" element={<ProtectedRoute roles={['SELLER', 'ADMIN']}><SellerAnalytics /></ProtectedRoute>} />

                {/* Admin */}
                <Route path="/admin" element={<ProtectedRoute roles={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />

                {/* Catch all */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Layout>
        </Router>
    </LiteModeProvider>
    </ThemeProvider>
    </AuthProvider>
  );
}

export default App;