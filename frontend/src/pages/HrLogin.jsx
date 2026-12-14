import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

export default function HrLogin() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/verify", { replace: true });
  }, [navigate]);

  return null;
}
