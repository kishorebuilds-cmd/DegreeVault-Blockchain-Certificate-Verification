import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar";

const Home = lazy(() => import("./pages/Home"));
const UniversityLogin = lazy(() => import("./pages/UniversityLogin"));
const StudentLogin = lazy(() => import("./pages/StudentLogin"));
const HrLogin = lazy(() => import("./pages/HrLogin"));
const UniversityDashboard = lazy(() => import("./pages/UniversityDashboard"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const IssueCertificate = lazy(() => import("./pages/IssueCertificate"));
const Verify = lazy(() => import("./pages/Verify"));
const UniversityCertificates = lazy(() =>
  import("./pages/UniversityCertificates")
);
const UniversityStudents = lazy(() => import("./pages/UniversityStudents"));
const UniversityRegister = lazy(() => import("./pages/UniversityRegister"));
const StudentRegister = lazy(() => import("./pages/StudentRegister"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

export default function App() {
  const location = useLocation();
  const showSharedNavbar = location.pathname !== "/";

  return (
    <>
      {showSharedNavbar && <Navbar />}
      <Suspense
        fallback={
          <div
            style={{
              minHeight: "100vh",
              background: "#050505",
              color: "#00f3ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "Orbitron, sans-serif",
            }}
          >
            INITIALIZING DEGREEVAULT...
          </div>
        }
      >
        <Routes>
          {/* PUBLIC ROUTES */}
          <Route path="/" element={<Home />} />
          <Route path="/login/university" element={<UniversityLogin />} />
          <Route path="/login/student" element={<StudentLogin />} />
          <Route path="/login/hr" element={<HrLogin />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/register/university" element={<UniversityRegister />} />
          <Route path="/student-register" element={<StudentRegister />} />
          <Route path="/admin/login" element={<AdminLogin />} />

          {/* ADMIN PORTAL */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* UNIVERSITY DASHBOARD */}
          <Route
            path="/university/dashboard"
            element={
              <ProtectedRoute role="university">
                <UniversityDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/university/issue"
            element={
              <ProtectedRoute role="university">
                <IssueCertificate />
              </ProtectedRoute>
            }
          />
          <Route
            path="/university/certificates"
            element={
              <ProtectedRoute role="university">
                <UniversityCertificates />
              </ProtectedRoute>
            }
          />
          <Route
            path="/university/students"
            element={
              <ProtectedRoute role="university">
                <UniversityStudents />
              </ProtectedRoute>
            }
          />

          {/* STUDENT DASHBOARD */}
          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute role="student">
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          {/* CATCH-ALL */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
