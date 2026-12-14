export const getToken = () => localStorage.getItem("token");

export const parseJwt = (token) => {
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

export const isAuthenticated = (requiredRole) => {
  const token = getToken();
  if (!token) return false;

  const payload = parseJwt(token);
  if (!payload) {
    localStorage.removeItem("token");
    return false;
  }

  if (payload.exp && payload.exp * 1000 < Date.now()) {
    localStorage.removeItem("token");
    return false;
  }

  if (requiredRole && payload.role !== requiredRole) {
    return false;
  }

  return true;
};

export const getActiveRole = () => {
  const token = getToken();
  if (!token) return null;
  const payload = parseJwt(token);
  if (!payload) return null;
  if (payload.exp && payload.exp * 1000 < Date.now()) {
    localStorage.removeItem("token");
    return null;
  }
  return payload.role || null;
};
