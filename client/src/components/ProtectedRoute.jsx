import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { LoadingState } from './LoadingState.jsx';
import { Unauthorized } from './Unauthorized.jsx';

export function ProtectedRoute({ admin = false, delivery = false, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingState label="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (admin && user.role !== 'admin') return <Unauthorized admin />;
  if (delivery && !['delivery', 'admin'].includes(user.role)) return <Unauthorized delivery />;
  return children;
}
