import React from "react";
import { cn } from "@/lib/utils";
const Footer = () => {
  return <footer className="bg-white border-t border-neutral-200 h-16 flex items-center mt-auto">
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col md:flex-row justify-between items-center">
          <div>
            <p className="text-sm text-neutral-500">
              © {new Date().getFullYear()} DASH - UX Metrics Platform
            </p>
          </div>
          
          <div className="flex items-center space-x-6">
            
            <a href="https://even-mustang-b6e.notion.site/ebd/211687c2c7c980f685c0fc2441a8f1ad" target="_blank" rel="noopener noreferrer" className="text-sm text-neutral-500 hover:text-blue-DEFAULT transition-colors">DASH Feedback Form</a>
          </div>
        </div>
      </div>
    </footer>;
};
export default Footer;