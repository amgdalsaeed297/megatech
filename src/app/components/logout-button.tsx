import { logout } from "@/app/actions/auth";
import { LogOut } from "lucide-react";

export function LogoutButton() {
  return (
    <form action={logout}>
      <button className="logout-button" type="submit">
        <LogOut size={15} />
        خروج
      </button>
    </form>
  );
}
