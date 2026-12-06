import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import { ToastContainer } from './components/ui/Toast';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Regions from './pages/Regions';
import Districts from './pages/Districts';
import Meters from './pages/Meters';
import Readings from './pages/Readings';
import Accounts from './pages/Accounts';
import Invoices from './pages/Invoices';
import Payments from './pages/Payments';
import Services from './pages/Services';
import Users from './pages/Users';
import Settings from './pages/Settings';
import Login from './pages/Login';

/**
 * Route guard: redirects to /login if user is not authenticated.
 */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

/**
 * Main app layout with sidebar & header (shown only when authenticated).
 */
function AppLayout() {
  return (
    <div className="flex h-screen bg-slate-100/60 font-sans text-right" dir="rtl">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="/regions" element={<Regions />} />
              <Route path="/districts" element={<Districts />} />
              <Route path="/meters" element={<Meters />} />
              <Route path="/readings" element={<Readings />} />
              <Route path="/accounts" element={<Accounts />} />
              <Route path="/invoices" element={<Invoices />} />
              <Route path="/payments" element={<Payments />} />
              <Route path="/services" element={<Services />} />
              <Route path="/users" element={<Users />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>

      {/* Global Notifications & Confirm Dialog */}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public route: Login */}
        <Route path="/login" element={<LoginGuard />} />

        {/* All other routes require authentication */}
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

/**
 * If already logged in, redirect to dashboard instead of showing login.
 */
function LoginGuard() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <Login />;
}
