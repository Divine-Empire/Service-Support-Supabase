import { Navigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { canOpenPage, landingPath, navigation } from '../config/navigation';

const ProtectedRoute = ({ children, requiredRole, pageKey }) => {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole && user?.role !== requiredRole) {
    return <Navigate to="/" replace />;
  }

  if (pageKey && !canOpenPage(user, pageKey)) {
    const landing = landingPath(user);
    const target = navigation.find((i) => i.href === landing);
    // Landing page itself not allowed: show a notice instead of redirecting in a loop.
    if (landing === '/' && target && !canOpenPage(user, target.name)) {
      return <div className="p-8 text-center text-slate-500">You do not have access to this page.</div>;
    }
    return <Navigate to={landing} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
