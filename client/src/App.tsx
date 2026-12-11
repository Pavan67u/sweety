import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/auth';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';

export function App() {
  const { session } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/signup" element={<AuthPage key="signup" signup />} />
      <Route
        path="/dashboard"
        element={
          session ? (
            <Dashboard user={session.user} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="*"
        element={<Navigate to={session ? '/dashboard' : '/login'} replace />}
      />
    </Routes>
  );
}
