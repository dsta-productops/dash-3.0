
// @ts-nocheck

import React from "react";
import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import CustomButton from "@/components/ui/CustomButton";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="premium-card p-12 max-w-lg w-full text-center animate-fade-in">
        <div className="bg-blue-100 rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-8">
          <span className="text-5xl font-bold text-blue-DEFAULT">404</span>
        </div>
        <h1 className="text-2xl font-bold text-neutral-900 mb-4">Page Not Found</h1>
        <p className="text-neutral-600 mb-8">
          The page you're looking for doesn't exist or has been moved to another URL.
        </p>
        <Link to="/">
          <CustomButton variant="primary" fullWidth>
            Return to Home
          </CustomButton>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
