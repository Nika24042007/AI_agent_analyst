import "../styles/AccountMenu.css";

type Props = {
  username: string;
  onLogout: () => void;
};

export function AccountMenu({ username, onLogout }: Props) {
  return (
    <div className="account-menu">
      <span className="account-name" title={username}>{username}</span>
      <button type="button" className="logout-button" onClick={onLogout}>
        Выйти
      </button>
    </div>
  );
}
