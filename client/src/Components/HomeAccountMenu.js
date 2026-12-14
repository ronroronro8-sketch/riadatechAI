import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ChevronDown, CircleUserRound, LogOut, LogIn, UserPlus, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { logoutUser } from "../store/authSlice";
import "./HomeAccountMenu.css";

function HomeAccountMenu({ locale = 'ar' }) {
  const ar = locale === 'ar';
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, isAuthenticated, error, status } = useSelector((state) => state.auth);
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (!menuRef.current || menuRef.current.contains(event.target)) {
        return;
      }

      setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleLogout() {
    const action = await dispatch(logoutUser());
    if (!logoutUser.fulfilled.match(action)) return;
    setOpen(false);
    navigate("/", { replace: true });
  }

  return (
    <div className="rt-home-account" ref={menuRef}>
      <button
        type="button"
        className="rt-home-account-button"
        onClick={() => setOpen((current) => !current)}
      >
        <CircleUserRound size={18} />
        <span>{isAuthenticated ? user?.name?.split(" ")[0] || (ar ? 'الحساب' : 'Account') : (ar ? 'الحساب' : 'Account')}</span>
        <ChevronDown size={16} />
      </button>

      {open ? (
        <div className="rt-home-account-menu">
          {isAuthenticated ? (
            <div className="rt-home-account-label">{user?.email}</div>
          ) : null}

          {!isAuthenticated ? (
            <>
              <Link
                to="/login"
                className="rt-home-account-link"
                onClick={() => setOpen(false)}
              >
                <LogIn size={16} />
                <span>{ar ? 'تسجيل الدخول' : 'Log in'}</span>
              </Link>
              <Link
                to="/register"
                className="rt-home-account-link"
                onClick={() => setOpen(false)}
              >
                <UserPlus size={16} />
                <span>{ar ? 'إنشاء حساب' : 'Register'}</span>
              </Link>
            </>
          ) : null}

          <Link
            to="/profile"
            className="rt-home-account-link"
            onClick={() => setOpen(false)}
          >
            <UserRound size={16} />
            <span>{ar ? 'الملف الشخصي' : 'Profile'}</span>
          </Link>

          {isAuthenticated ? (
            <button type="button" className="rt-home-account-logout" onClick={handleLogout} disabled={status === "loading"} title={error || undefined}>
              <LogOut size={16} />
              <span>{ar ? 'تسجيل الخروج' : 'Log out'}</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default HomeAccountMenu;
