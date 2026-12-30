import React, { useEffect, useState } from "react";
import SiteLayout from "./components/SiteLayout";
import HomePage from "./pages/HomePage";
import ProductsPage from "./pages/ProductsPage";
import DashboardPage from "./pages/DashboardPage";
import {
  ContactPage,
  PrivacyPage,
  RefundPolicyPage,
  ShippingPolicyPage,
  TermsPage
} from "./pages/PolicyPages";

function normalizePath(pathname) {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(() =>
    normalizePath(window.location.pathname)
  );

  useEffect(() => {
    function onPopState() {
      setCurrentPath(normalizePath(window.location.pathname));
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function navigate(targetPath) {
    const clean = normalizePath(targetPath);
    if (clean !== currentPath) {
      window.history.pushState({}, "", clean);
      setCurrentPath(clean);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  let content;
  switch (currentPath) {
    case "/products":
      content = <ProductsPage onNavigate={navigate} />;
      break;
    case "/dashboard":
      content = <DashboardPage />;
      break;
    case "/contact":
      content = <ContactPage />;
      break;
    case "/terms":
      content = <TermsPage />;
      break;
    case "/privacy":
      content = <PrivacyPage />;
      break;
    case "/refund-policy":
      content = <RefundPolicyPage />;
      break;
    case "/shipping-policy":
      content = <ShippingPolicyPage />;
      break;
    default:
      content = <HomePage onNavigate={navigate} />;
      break;
  }

  return (
    <SiteLayout currentPath={currentPath} onNavigate={navigate}>
      {content}
    </SiteLayout>
  );
}
