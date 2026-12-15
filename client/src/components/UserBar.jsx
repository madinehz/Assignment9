import { useAuth } from '../AuthContext.jsx';

export default function UserBar() {
  const { user, logout } = useAuth();

  return (
    <header className="user-bar">
      <span>
        Signed in as <strong>{user.email}</strong> ({user.role})
      </span>
      <button type="button" onClick={() => logout()}>
        Log out
      </button>
    </header>
  );
}